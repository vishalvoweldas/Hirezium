import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { NextRequest } from 'next/server'
import { UserRole, FileScanStatus } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { generateToken } from '../lib/auth'
import { GET as resumeSignGET } from '../app/api/resume/sign/route'
import { GET as resumeViewGET } from '../app/api/resume/view/route'

process.env.JWT_SECRET = 'stage72-checkpoint5-jwt-secret-32-bytes!'
process.env.MALWARE_SCANNING_ENABLED = 'true'

let passed = 0
async function test(name: string, fn: () => Promise<void> | void) {
    await fn()
    console.log(`  PASS: ${name}`)
    passed++
}

function read(rel: string) {
    return fs.readFileSync(path.join(process.cwd(), rel), 'utf8')
}

async function run() {
    console.log('Stage 7.2 Checkpoint 5 — Integrated File Scan Gate Tests')

    const adminToken = generateToken({ userId: 'u_admin', email: 'a@b.c', role: UserRole.ADMIN, tokenVersion: 1 })
    const candToken = generateToken({ userId: 'u_cand', email: 'c@b.c', role: UserRole.CANDIDATE, tokenVersion: 1 })

    const origUser = prisma.user.findUnique
    const origScan = prisma.fileScanRecord.findUnique
    const origProfile = prisma.candidateProfile.findFirst
    const origApp = prisma.application.findFirst
    const origInfo = console.info
    console.info = () => {}

    const scanState = new Map<string, FileScanStatus | null>()
    ;(prisma.user as any).findUnique = async () => ({ tokenVersion: 1 })
    ;(prisma.candidateProfile as any).findFirst = async () => null
    ;(prisma.application as any).findFirst = async () => null
    ;(prisma.fileScanRecord as any).findUnique = async ({ where }: any) => {
        const st = scanState.get(where.publicId)
        if (!st) return null
        return { id: 'fsr_1', status: st, sha256Checksum: 'a'.repeat(64) }
    }

    const req = (route: string, publicId: string, token: string) =>
        new NextRequest(`http://localhost${route}?publicId=${encodeURIComponent(publicId)}`, {
            headers: { authorization: `Bearer ${token}` },
        })

    try {
        for (const [label, status] of [
            ['LEGACY_UNSCANNED (missing record)', null],
            ['PENDING_SCAN', FileScanStatus.PENDING_SCAN],
            ['QUARANTINED', FileScanStatus.QUARANTINED],
            ['SCAN_FAILED', FileScanStatus.SCAN_FAILED],
        ] as Array<[string, FileScanStatus | null]>) {
            const pid = `hirezium/resumes/blocked_${label.replace(/\W+/g, '_')}.pdf`
            scanState.set(pid, status)
            await test(`Admin is BLOCKED (403) from /api/resume/sign and /view for ${label}`, async () => {
                assert.strictEqual((await resumeSignGET(req('/api/resume/sign', pid, adminToken))).status, 403)
                assert.strictEqual((await resumeViewGET(req('/api/resume/view', pid, adminToken))).status, 403)
            })
        }

        const cleanPid = 'hirezium/resumes/verified_clean.pdf'
        scanState.set(cleanPid, FileScanStatus.CLEAN)

        await test('Admin CAN mint signed URL (200) for verified CLEAN file', async () => {
            assert.strictEqual((await resumeSignGET(req('/api/resume/sign', cleanPid, adminToken))).status, 200)
        })

        await test('Unauthorized candidate is STILL denied (403) on verified CLEAN file (ownership independent)', async () => {
            assert.strictEqual((await resumeSignGET(req('/api/resume/sign', cleanPid, candToken))).status, 403)
        })

        await test('All 5 file entry/access pathways enforce the scan gate in source', () => {
            assert.ok(read('app/api/upload/resume/route.ts').includes('registerPendingFileUpload'))
            assert.ok(read('app/api/upload/resume/route.ts').includes('scanFileBuffer'))
            assert.ok(read('app/api/upload/resume/route.ts').includes("effectiveScanStatus === 'CLEAN'"))
            assert.ok(read('app/api/resume/view/route.ts').includes('checkFileScanAccess'))
            assert.ok(read('app/api/resume/sign/route.ts').includes('checkFileScanAccess'))
            assert.ok(read('app/api/analytics/placements/upload/route.ts').includes('scanFileBuffer'))
            assert.ok(read('app/api/jobs/[id]/stages/upload/route.ts').includes('scanFileBuffer'))
        })

        console.log(`\nALL ${passed}/${passed} CHECKPOINT 5 INTEGRATED ACCESS GATE TESTS PASSED.`)
    } finally {
        console.info = origInfo
        ;(prisma.user as any).findUnique = origUser
        ;(prisma.fileScanRecord as any).findUnique = origScan
        ;(prisma.candidateProfile as any).findFirst = origProfile
        ;(prisma.application as any).findFirst = origApp
    }
}

run().catch((err) => {
    console.error('Checkpoint 5 tests FAILED:', err)
    process.exit(1)
})
