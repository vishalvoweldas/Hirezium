import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { verifyScannerWebhookSignature } from '@/lib/malware-scanner'
import { applyVerifiedScanResult } from '@/lib/file-scan-gate'

export const dynamic = 'force-dynamic'

const callbackSchema = z.object({
    publicId: z.string().min(1).max(300),
    sha256Checksum: z.string().regex(/^[0-9a-fA-F]{64}$/),
    verdict: z.enum(['CLEAN', 'QUARANTINED', 'SCAN_FAILED']),
    scannerName: z.string().min(1).max(60),
    scannerVersion: z.string().max(40).optional(),
    signature: z.string().max(160).optional(),
})

/**
 * POST /api/webhooks/file-scan
 * Authenticated machine-to-machine callback for dedicated malware scanner workers.
 * - Exempt from browser CSRF (/api/webhooks/*)
 * - Verifies HMAC-SHA256 over exact raw request body + ±5m timestamp tolerance
 * - Binds result to exact publicId AND sha256Checksum
 * - Handles duplicate callbacks idempotently without extra state transitions or audit logs
 */
export async function POST(request: NextRequest) {
    try {
        const rawBody = await request.text()
        const auth = verifyScannerWebhookSignature({
            rawBody,
            timestampHeader: request.headers.get('x-scanner-timestamp'),
            signatureHeader: request.headers.get('x-scanner-signature'),
        })
        if (!auth.ok) {
            return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: 401 })
        }

        let json: unknown
        try {
            json = JSON.parse(rawBody)
        } catch {
            return NextResponse.json({ error: 'Malformed JSON payload' }, { status: 400 })
        }

        const parsed = callbackSchema.safeParse(json)
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || 'Invalid scan callback payload' },
                { status: 400 }
            )
        }

        const data = parsed.data
        const existing = await prisma.fileScanRecord.findUnique({
            where: { publicId: data.publicId },
            select: { status: true, sha256Checksum: true },
        })
        if (!existing) {
            return NextResponse.json({ error: 'Scan record not found' }, { status: 404 })
        }

        // Stale / replaced-file checksum protection
        if (existing.sha256Checksum.toLowerCase() !== data.sha256Checksum.toLowerCase()) {
            return NextResponse.json(
                { error: 'Checksum mismatch — stale or superseded scan callback rejected.' },
                { status: 409 }
            )
        }

        // Idempotent duplicate callback handling
        if (existing.status === data.verdict) {
            return NextResponse.json({ ok: true, idempotent: true, status: existing.status })
        }

        const result = await applyVerifiedScanResult({
            publicId: data.publicId,
            sha256Checksum: data.sha256Checksum,
            nextStatus: data.verdict,
            scannerName: data.scannerName,
            scannerVersion: data.scannerVersion,
            resultMetadata: data.signature ? { signature: data.signature } : undefined,
        })

        if (!result.ok) {
            return NextResponse.json({ error: result.error }, { status: 409 })
        }

        return NextResponse.json({ ok: true, status: result.record.status })
    } catch (error) {
        console.error('File scan webhook error:', error instanceof Error ? error.message : 'unknown')
        return NextResponse.json({ error: 'Failed to process scan callback' }, { status: 500 })
    }
}
