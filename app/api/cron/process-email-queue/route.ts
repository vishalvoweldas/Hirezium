import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { EmailStatus, BulkCampaignStatus } from '@prisma/client'
import { attemptSendNotification } from '@/lib/email'
import crypto from 'crypto'

export const dynamic = 'force-dynamic'

const STALE_LOCK_MS = 5 * 60 * 1000 // 5 minutes
const DEFAULT_BATCH_LIMIT = 20

function constantTimeEquals(provided: string, expected: string): boolean {
    if (!provided || !expected) return false
    const a = Buffer.from(provided, 'utf8')
    const b = Buffer.from(expected, 'utf8')
    if (a.length !== b.length) return false
    return crypto.timingSafeEqual(a, b)
}

function isAuthorizedCron(request: NextRequest): boolean {
    const secret = process.env.CRON_SECRET?.trim()
    if (!secret) return false
    const authHeader = request.headers.get('authorization') || ''
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    const headerSecret = request.headers.get('x-cron-secret')?.trim() || ''
    return constantTimeEquals(bearer, secret) || constantTimeEquals(headerSecret, secret)
}

/**
 * GET / POST /api/cron/process-email-queue
 * Protected background worker endpoint compatible with Vercel Cron or external schedulers.
 * - Recovers stale SENDING locks (> 5 min)
 * - Atomically claims up to N due QUEUED / retryable FAILED notifications
 * - Re-checks recipient eligibility right before SMTP send inside attemptSendNotification
 * - Updates parent BulkEmailCampaign status accurately (never marks COMPLETED while queued items remain)
 */
async function processQueue(request: NextRequest) {
    if (!isAuthorizedCron(request)) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const workerId = `worker-${crypto.randomBytes(4).toString('hex')}`
    const now = new Date()
    const staleBefore = new Date(now.getTime() - STALE_LOCK_MS)

    try {
        // 1. Recover stale SENDING records
        const recovered = await prisma.emailNotification.updateMany({
            where: {
                status: EmailStatus.SENDING,
                lockedAt: { lt: staleBefore },
            },
            data: {
                status: EmailStatus.QUEUED,
                lockedAt: null,
                lockedBy: null,
            },
        })

        // 2. Find due candidates
        const candidates = await prisma.emailNotification.findMany({
            where: {
                lockedAt: null,
                OR: [
                    { status: EmailStatus.QUEUED },
                    {
                        status: EmailStatus.FAILED,
                        nextRetryAt: { lte: now },
                    },
                ],
            },
            select: { id: true, bulkCampaignId: true },
            orderBy: { createdAt: 'asc' },
            take: DEFAULT_BATCH_LIMIT,
        })

        let accepted = 0
        let failed = 0
        let skipped = 0
        const touchedCampaignIds = new Set<string>()

        for (const item of candidates) {
            // Atomic claim so concurrent workers cannot double-send
            const claim = await prisma.emailNotification.updateMany({
                where: {
                    id: item.id,
                    lockedAt: null,
                    status: { in: [EmailStatus.QUEUED, EmailStatus.FAILED] },
                },
                data: {
                    lockedAt: now,
                    lockedBy: workerId,
                },
            })
            if (claim.count === 0) continue

            const res = await attemptSendNotification(item.id)
            if (res.accepted) accepted++
            else if (res.status === EmailStatus.SKIPPED) skipped++
            else failed++

            if (item.bulkCampaignId) {
                touchedCampaignIds.add(item.bulkCampaignId)
            }
        }

        // 3. Synchronize parent BulkEmailCampaign statuses accurately
        for (const campaignId of touchedCampaignIds) {
            const grouped = await prisma.emailNotification.groupBy({
                by: ['status'],
                where: { bulkCampaignId: campaignId },
                _count: { _all: true },
            })

            let remaining = 0
            let sentCount = 0
            let failedCount = 0
            let skippedCount = 0
            for (const g of grouped) {
                if (g.status === EmailStatus.QUEUED || g.status === EmailStatus.SENDING) {
                    remaining += g._count._all
                } else if (g.status === EmailStatus.ACCEPTED || g.status === EmailStatus.DELIVERED) {
                    sentCount += g._count._all
                } else if (g.status === EmailStatus.FAILED) {
                    failedCount += g._count._all
                } else if (g.status === EmailStatus.SKIPPED) {
                    skippedCount += g._count._all
                }
            }

            let status: BulkCampaignStatus = BulkCampaignStatus.PROCESSING
            if (remaining === 0) {
                if (failedCount > 0 && sentCount > 0) status = BulkCampaignStatus.PARTIAL_FAILURE
                else if (failedCount > 0 && sentCount === 0) status = BulkCampaignStatus.FAILED
                else status = BulkCampaignStatus.COMPLETED
            }

            await prisma.bulkEmailCampaign.update({
                where: { id: campaignId },
                data: {
                    sentCount,
                    failedCount,
                    skippedCount,
                    status,
                    lastProcessedAt: new Date(),
                    ...(remaining === 0 ? { completedAt: new Date() } : {}),
                },
            })
        }

        return NextResponse.json({
            workerId,
            recoveredStale: recovered.count,
            processed: accepted + failed + skipped,
            accepted,
            failed,
            skipped,
            campaignsUpdated: touchedCampaignIds.size,
        })
    } catch (error) {
        console.error('Cron process-email-queue error:', error)
        return NextResponse.json({ error: 'Queue processing failed' }, { status: 500 })
    }
}

export const GET = processQueue
export const POST = processQueue
