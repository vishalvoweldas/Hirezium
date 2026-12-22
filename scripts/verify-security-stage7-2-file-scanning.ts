import assert from 'assert'
import net from 'net'
import crypto from 'crypto'
import { NextRequest } from 'next/server'
import { FileScanStatus } from '@prisma/client'
import { prisma } from '../lib/prisma'
import {
    scanBufferWithClamAv,
    scanFileBuffer,
    signScannerWebhookPayload,
    computeRetryBackoffMs,
} from '../lib/malware-scanner'
import { POST as webhookPOST } from '../app/api/webhooks/file-scan/route'

// Standard harmless antivirus test string (EICAR — NOT executable malware)
const EICAR_TEST_STRING = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'

let passed = 0
async function test(name: string, fn: () => Promise<void> | void) {
    await fn()
    console.log(`  PASS: ${name}`)
    passed++
}

function startMockClamAvServer(
    mode: 'normal' | 'corrupt' | 'truncated' | 'hang'
): Promise<{ port: number; close: () => Promise<void> }> {
    return new Promise((resolve) => {
        const server = net.createServer((socket) => {
            let received = Buffer.alloc(0)
            let headerParsed = false
            let body = Buffer.alloc(0)

            socket.on('data', (chunk) => {
                received = Buffer.concat([received, chunk])
                if (!headerParsed) {
                    const nulIdx = received.indexOf(0x00)
                    if (nulIdx === -1) return
                    received = received.subarray(nulIdx + 1)
                    headerParsed = true
                }
                while (received.length >= 4) {
                    const len = received.readUInt32BE(0)
                    if (len === 0) {
                        if (mode === 'hang') return
                        if (mode === 'truncated') {
                            socket.end()
                            return
                        }
                        if (mode === 'corrupt') {
                            socket.end('GARBAGE_RESPONSE\n')
                            return
                        }
                        const isEicar = body.toString('utf8').includes('EICAR-STANDARD-ANTIVIRUS-TEST-FILE')
                        socket.end(isEicar ? 'stream: Eicar-Test-Signature FOUND\0' : 'stream: OK\0')
                        return
                    }
                    if (received.length < 4 + len) return
                    body = Buffer.concat([body, received.subarray(4, 4 + len)])
                    received = received.subarray(4 + len)
                }
            })
        })
        server.listen(0, '127.0.0.1', () => {
            const addr = server.address() as { port: number }
            resolve({
                port: addr.port,
                close: () => new Promise<void>((res) => server.close(() => res())),
            })
        })
    })
}

async function run() {
    console.log('Stage 7.2 Checkpoint 4 — Antivirus Scanner Adapter & Webhook Tests')

    // 1. Unconfigured scanner fails closed
    await test('Unconfigured scanner fails closed to SCAN_FAILED (never CLEAN)', async () => {
        delete process.env.CLAMAV_HOST
        const res = await scanFileBuffer(Buffer.from('%PDF-1.7-clean'))
        assert.strictEqual(res.verdict, 'SCAN_FAILED')
    })

    // 2. Real ClamAV INSTREAM TCP tests
    const normalSrv = await startMockClamAvServer('normal')
    try {
        await test('ClamAV INSTREAM: clean file returns CLEAN', async () => {
            const res = await scanBufferWithClamAv(Buffer.from('%PDF-1.7-clean-content'), {
                host: '127.0.0.1',
                port: normalSrv.port,
                timeoutMs: 3000,
            })
            assert.strictEqual(res.verdict, 'CLEAN')
        })
        await test('ClamAV INSTREAM: EICAR test signature returns QUARANTINED', async () => {
            const res = await scanBufferWithClamAv(Buffer.from(EICAR_TEST_STRING), {
                host: '127.0.0.1',
                port: normalSrv.port,
                timeoutMs: 3000,
            })
            assert.strictEqual(res.verdict, 'QUARANTINED')
            assert.ok(res.signature?.includes('Eicar'))
        })
        await test('ClamAV INSTREAM: oversized buffer rejected as SCAN_FAILED', async () => {
            const res = await scanBufferWithClamAv(Buffer.alloc(2048, 0x41), {
                host: '127.0.0.1',
                port: normalSrv.port,
                maxBytes: 1024,
            })
            assert.strictEqual(res.verdict, 'SCAN_FAILED')
        })
    } finally {
        await normalSrv.close()
    }

    await test('ClamAV outage (closed port) fails closed to SCAN_FAILED', async () => {
        const res = await scanBufferWithClamAv(Buffer.from('test'), {
            host: '127.0.0.1',
            port: normalSrv.port, // already closed
            timeoutMs: 1000,
        })
        assert.strictEqual(res.verdict, 'SCAN_FAILED')
    })

    const corruptSrv = await startMockClamAvServer('corrupt')
    try {
        await test('Corrupt scanner response fails closed to SCAN_FAILED', async () => {
            const res = await scanBufferWithClamAv(Buffer.from('abc'), { host: '127.0.0.1', port: corruptSrv.port, timeoutMs: 2000 })
            assert.strictEqual(res.verdict, 'SCAN_FAILED')
        })
    } finally {
        await corruptSrv.close()
    }

    const truncSrv = await startMockClamAvServer('truncated')
    try {
        await test('Truncated scanner response fails closed to SCAN_FAILED', async () => {
            const res = await scanBufferWithClamAv(Buffer.from('abc'), { host: '127.0.0.1', port: truncSrv.port, timeoutMs: 2000 })
            assert.strictEqual(res.verdict, 'SCAN_FAILED')
        })
    } finally {
        await truncSrv.close()
    }

    const hangSrv = await startMockClamAvServer('hang')
    try {
        await test('Scanner timeout fails closed to SCAN_FAILED', async () => {
            const res = await scanBufferWithClamAv(Buffer.from('abc'), { host: '127.0.0.1', port: hangSrv.port, timeoutMs: 200 })
            assert.strictEqual(res.verdict, 'SCAN_FAILED')
        })
    } finally {
        await hangSrv.close()
    }

    await test('Retry backoff is bounded (30s -> 2m -> 10m -> null)', () => {
        assert.strictEqual(computeRetryBackoffMs(0), 30_000)
        assert.strictEqual(computeRetryBackoffMs(1), 120_000)
        assert.strictEqual(computeRetryBackoffMs(2), 600_000)
        assert.strictEqual(computeRetryBackoffMs(3), null)
    })

    // 3. Signed webhook callback tests
    const webhookSecret = 'stage72-scanner-webhook-secret-32-bytes!'
    process.env.SCANNER_WEBHOOK_SECRET = webhookSecret
    const checksum = crypto.createHash('sha256').update('file-v1').digest('hex')
    const wrongChecksum = crypto.createHash('sha256').update('file-v2').digest('hex')
    const recStore: Record<string, any> = {
        'hirezium/resumes/scan1.pdf': {
            id: 'fsr_1',
            publicId: 'hirezium/resumes/scan1.pdf',
            sha256Checksum: checksum,
            status: FileScanStatus.PENDING_SCAN,
            retryCount: 0,
        },
    }

    const origFind = prisma.fileScanRecord.findUnique
    const origUpdate = prisma.fileScanRecord.update
    const origInfo = console.info
    console.info = () => {}
    ;(prisma.fileScanRecord as any).findUnique = async ({ where }: any) => {
        const r = recStore[where.publicId]
        return r ? { ...r } : null
    }
    ;(prisma.fileScanRecord as any).update = async ({ where, data }: any) => {
        for (const r of Object.values(recStore)) {
            if (r.id === where.id) {
                Object.assign(r, data)
                return { ...r }
            }
        }
        throw new Error('not found')
    }

    const postWebhook = (payload: string, ts: string, sig: string) =>
        webhookPOST(
            new NextRequest('http://localhost/api/webhooks/file-scan', {
                method: 'POST',
                headers: {
                    'content-type': 'application/json',
                    'x-scanner-timestamp': ts,
                    'x-scanner-signature': sig,
                },
                body: payload,
            })
        )

    try {
        const nowTs = String(Math.floor(Date.now() / 1000))
        const body = JSON.stringify({
            publicId: 'hirezium/resumes/scan1.pdf',
            sha256Checksum: checksum,
            verdict: 'QUARANTINED',
            scannerName: 'clamav',
            signature: 'Eicar-Test-Signature',
        })
        const validSig = signScannerWebhookPayload(body, nowTs, webhookSecret)

        await test('Webhook rejects forged signature (401)', async () => {
            assert.strictEqual((await postWebhook(body, nowTs, 'a'.repeat(64))).status, 401)
        })
        await test('Webhook rejects tampered payload (401)', async () => {
            assert.strictEqual((await postWebhook(body + ' ', nowTs, validSig)).status, 401)
        })
        await test('Webhook rejects expired/replayed timestamp (401)', async () => {
            const oldTs = String(Math.floor(Date.now() / 1000) - 600)
            const oldSig = signScannerWebhookPayload(body, oldTs, webhookSecret)
            assert.strictEqual((await postWebhook(body, oldTs, oldSig)).status, 401)
        })
        await test('Webhook rejects stale checksum mismatch (409)', async () => {
            const staleBody = JSON.stringify({
                publicId: 'hirezium/resumes/scan1.pdf',
                sha256Checksum: wrongChecksum,
                verdict: 'CLEAN',
                scannerName: 'clamav',
            })
            const staleSig = signScannerWebhookPayload(staleBody, nowTs, webhookSecret)
            assert.strictEqual((await postWebhook(staleBody, nowTs, staleSig)).status, 409)
        })
        await test('Webhook accepts valid signed QUARANTINED callback (200)', async () => {
            const res = await postWebhook(body, nowTs, validSig)
            assert.strictEqual(res.status, 200)
            assert.strictEqual(recStore['hirezium/resumes/scan1.pdf'].status, FileScanStatus.QUARANTINED)
        })
        await test('Webhook handles duplicate callback idempotently (200 idempotent:true)', async () => {
            const res = await postWebhook(body, nowTs, validSig)
            assert.strictEqual(res.status, 200)
            const json = await res.json()
            assert.strictEqual(json.idempotent, true)
        })
        await test('Webhook rejects QUARANTINED -> CLEAN transition (409)', async () => {
            const flipBody = JSON.stringify({
                publicId: 'hirezium/resumes/scan1.pdf',
                sha256Checksum: checksum,
                verdict: 'CLEAN',
                scannerName: 'clamav',
            })
            const flipSig = signScannerWebhookPayload(flipBody, nowTs, webhookSecret)
            assert.strictEqual((await postWebhook(flipBody, nowTs, flipSig)).status, 409)
        })
    } finally {
        console.info = origInfo
        ;(prisma.fileScanRecord as any).findUnique = origFind
        ;(prisma.fileScanRecord as any).update = origUpdate
    }

    console.log(`\nALL ${passed}/${passed} CHECKPOINT 4 SCANNER & WEBHOOK TESTS PASSED.`)
}

run().catch((err) => {
    console.error('Checkpoint 4 tests FAILED:', err)
    process.exit(1)
})
