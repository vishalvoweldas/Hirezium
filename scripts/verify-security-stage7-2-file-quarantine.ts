import assert from 'assert'
import { FileScanStatus } from '@prisma/client'
import { prisma } from '../lib/prisma'
import {
    computeFileChecksum,
    isValidScanTransition,
    checkFileScanAccess,
    registerPendingFileUpload,
    applyVerifiedScanResult,
} from '../lib/file-scan-gate'

let passed = 0
async function test(name: string, fn: () => Promise<void> | void) {
    await fn()
    console.log(`  PASS: ${name}`)
    passed++
}

async function run() {
    process.env.MALWARE_SCANNING_ENABLED = 'true'
    console.log('Stage 7.2 Checkpoint 3 — File Quarantine Architecture Tests')

    // In-memory stub for FileScanRecord (zero prod DB writes)
    const store = new Map<string, any>()
    const origFind = prisma.fileScanRecord.findUnique
    const origUpsert = prisma.fileScanRecord.upsert
    const origUpdate = prisma.fileScanRecord.update

    ;(prisma.fileScanRecord as any).findUnique = async ({ where }: any) => {
        const rec = store.get(where.publicId)
        return rec ? { ...rec } : null
    }
    ;(prisma.fileScanRecord as any).upsert = async ({ where, create, update }: any) => {
        const prev = store.get(where.publicId)
        const next = prev
            ? { ...prev, ...update, id: prev.id, updatedAt: new Date() }
            : { ...create, id: `fsr_${store.size + 1}`, createdAt: new Date(), updatedAt: new Date() }
        store.set(where.publicId, next)
        return { ...next }
    }
    ;(prisma.fileScanRecord as any).update = async ({ where, data }: any) => {
        for (const [k, v] of store.entries()) {
            if (v.id === where.id) {
                const updated = {
                    ...v,
                    ...data,
                    retryCount: data.retryCount?.increment ? v.retryCount + data.retryCount.increment : v.retryCount,
                    updatedAt: new Date(),
                }
                store.set(k, updated)
                return { ...updated }
            }
        }
        throw new Error('Not found')
    }

    // Silence structured audit output during unit test
    const origInfo = console.info
    console.info = () => {}

    try {
        await test('Validates strict state-machine transitions', () => {
            assert.strictEqual(isValidScanTransition(FileScanStatus.PENDING_SCAN, FileScanStatus.CLEAN), true)
            assert.strictEqual(isValidScanTransition(FileScanStatus.PENDING_SCAN, FileScanStatus.QUARANTINED), true)
            assert.strictEqual(isValidScanTransition(FileScanStatus.PENDING_SCAN, FileScanStatus.SCAN_FAILED), true)
            assert.strictEqual(isValidScanTransition(FileScanStatus.SCAN_FAILED, FileScanStatus.CLEAN), false)
            assert.strictEqual(isValidScanTransition(FileScanStatus.LEGACY_UNSCANNED, FileScanStatus.CLEAN), false)
            assert.strictEqual(isValidScanTransition(FileScanStatus.QUARANTINED, FileScanStatus.CLEAN), false)
            assert.strictEqual(isValidScanTransition(FileScanStatus.CLEAN, FileScanStatus.QUARANTINED), true)
        })

        await test('Missing scan record (legacy file) is BLOCKED as LEGACY_UNSCANNED', async () => {
            const res = await checkFileScanAccess('hirezium/resumes/legacy_unscanned.pdf')
            assert.strictEqual(res.allowed, false)
            assert.strictEqual(res.status, FileScanStatus.LEGACY_UNSCANNED)
        })

        const checksumV1 = computeFileChecksum(Buffer.from('%PDF-1.7-v1'))
        const checksumV2 = computeFileChecksum(Buffer.from('%PDF-1.7-v2-replaced'))
        const pid = 'hirezium/resumes/123_candidate.pdf'

        await test('New upload registers as PENDING_SCAN and is BLOCKED from access', async () => {
            await registerPendingFileUpload({
                ownerId: 'u_1',
                resourceType: 'RESUME',
                publicId: pid,
                originalFilename: 'resume.pdf',
                mimeType: 'application/pdf',
                sizeBytes: 1024,
                sha256Checksum: checksumV1,
            })
            const check = await checkFileScanAccess(pid)
            assert.strictEqual(check.allowed, false)
            assert.strictEqual(check.status, FileScanStatus.PENDING_SCAN)
        })

        await test('Scan result with mismatched checksum is rejected (stale/forged protection)', async () => {
            const bad = await applyVerifiedScanResult({
                publicId: pid,
                sha256Checksum: checksumV2,
                nextStatus: FileScanStatus.CLEAN,
                scannerName: 'clamav',
            })
            assert.strictEqual(bad.ok, false)
            const check = await checkFileScanAccess(pid)
            assert.strictEqual(check.allowed, false)
        })

        await test('Verified CLEAN scan with exact checksum enables access', async () => {
            const ok = await applyVerifiedScanResult({
                publicId: pid,
                sha256Checksum: checksumV1,
                nextStatus: FileScanStatus.CLEAN,
                scannerName: 'clamav',
                scannerVersion: '1.4.0',
            })
            assert.strictEqual(ok.ok, true)
            assert.strictEqual((await checkFileScanAccess(pid, { expectedChecksum: checksumV1 })).allowed, true)
            // Mismatched runtime checksum still blocked
            assert.strictEqual((await checkFileScanAccess(pid, { expectedChecksum: checksumV2 })).allowed, false)
        })

        await test('Replacing a CLEAN file invalidates prior scan and resets to PENDING_SCAN', async () => {
            await registerPendingFileUpload({
                ownerId: 'u_1',
                resourceType: 'RESUME',
                publicId: pid,
                originalFilename: 'resume_v2.pdf',
                mimeType: 'application/pdf',
                sizeBytes: 2048,
                sha256Checksum: checksumV2,
            })
            const check = await checkFileScanAccess(pid)
            assert.strictEqual(check.allowed, false)
            assert.strictEqual(check.status, FileScanStatus.PENDING_SCAN)
            const rec = store.get(pid)
            assert.strictEqual(rec.scannerName, null)
            assert.strictEqual(rec.scannedAt, null)
        })

        await test('SCAN_FAILED and QUARANTINED files remain blocked and cannot jump directly to CLEAN', async () => {
            const failRes = await applyVerifiedScanResult({
                publicId: pid,
                sha256Checksum: checksumV2,
                nextStatus: FileScanStatus.SCAN_FAILED,
                scannerName: 'clamav',
            })
            assert.strictEqual(failRes.ok, true)
            assert.strictEqual((await checkFileScanAccess(pid)).allowed, false)
            const badJump = await applyVerifiedScanResult({
                publicId: pid,
                sha256Checksum: checksumV2,
                nextStatus: FileScanStatus.CLEAN,
                scannerName: 'clamav',
            })
            assert.strictEqual(badJump.ok, false)
        })

        console.log(`\nALL ${passed}/${passed} CHECKPOINT 3 FILE QUARANTINE TESTS PASSED.`)
    } finally {
        console.info = origInfo
        ;(prisma.fileScanRecord as any).findUnique = origFind
        ;(prisma.fileScanRecord as any).upsert = origUpsert
        ;(prisma.fileScanRecord as any).update = origUpdate
    }
}

run().catch((err) => {
    console.error('Checkpoint 3 tests FAILED:', err)
    process.exit(1)
})
