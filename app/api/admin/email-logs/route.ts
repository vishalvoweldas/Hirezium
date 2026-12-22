import { NextResponse } from 'next/server'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole, EmailStatus } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { attemptSendNotification, processBulkCampaignBatch, retryDueNotifications } from '@/lib/email'

// GET /api/admin/email-logs - Paginated email outbox logs, stats, and bulk campaigns
async function getEmailLogsHandler(request: AuthenticatedRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const status = searchParams.get('status')
        const eventType = searchParams.get('eventType')
        const recipient = searchParams.get('recipient')
        const bulkCampaignId = searchParams.get('bulkCampaignId')
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '25', 10)))

        const where: any = {}
        if (status && status !== 'ALL' && Object.values(EmailStatus).includes(status as EmailStatus)) {
            where.status = status as EmailStatus
        }
        if (eventType && eventType !== 'ALL') {
            where.eventType = eventType
        }
        if (recipient && recipient.trim()) {
            where.recipient = { contains: recipient.trim().toLowerCase(), mode: 'insensitive' }
        }
        if (bulkCampaignId) {
            where.bulkCampaignId = bulkCampaignId
        }

        const [logs, total, statsRaw, campaigns] = await Promise.all([
            prisma.emailNotification.findMany({
                where,
                select: {
                    id: true,
                    eventType: true,
                    recipient: true,
                    subject: true,
                    templateId: true,
                    isTransactional: true,
                    status: true,
                    providerMessageId: true,
                    attemptCount: true,
                    maxAttempts: true,
                    nextRetryAt: true,
                    errorClass: true,
                    lastError: true,
                    applicationId: true,
                    invitationId: true,
                    clientEnquiryId: true,
                    contactEnquiryId: true,
                    bulkCampaignId: true,
                    createdAt: true,
                    lastAttemptAt: true,
                    acceptedAt: true,
                    deliveredAt: true,
                    bouncedAt: true,
                },
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            prisma.emailNotification.count({ where }),
            prisma.emailNotification.groupBy({
                by: ['status'],
                _count: { _all: true },
            }),
            prisma.bulkEmailCampaign.findMany({
                where: { isDraft: false },
                orderBy: { createdAt: 'desc' },
                take: 15,
            }),
        ])

        const campaignIds = campaigns.map((c) => c.id)
        const jobIds = Array.from(new Set(campaigns.map((c) => c.jobId).filter(Boolean) as string[]))

        const [trackingEvents, appConvAgg, jobsList] = campaignIds.length > 0
            ? await Promise.all([
                prisma.campaignTrackingEvent.findMany({
                    where: {
                        campaignId: { in: campaignIds },
                        eventType: { in: ['OPEN', 'CLICK', 'APPLY_CLICK'] },
                    },
                    select: {
                        campaignId: true,
                        eventType: true,
                        recipientKey: true,
                        ctaId: true,
                        ctaLabel: true,
                    },
                }),
                prisma.application.groupBy({
                    by: ['bulkCampaignId'],
                    where: { bulkCampaignId: { in: campaignIds } },
                    _count: { _all: true },
                }),
                jobIds.length > 0
                    ? prisma.job.findMany({
                        where: { id: { in: jobIds } },
                        select: { id: true, title: true },
                    })
                    : Promise.resolve([]),
            ])
            : [[], [], []]

        const jobTitleMap = new Map(jobsList.map((j) => [j.id, j.title]))

        interface CampaignMetricBucket {
            totalOpens: number
            uniqueOpenKeys: Set<string>
            totalClicks: number
            uniqueClickKeys: Set<string>
            applyClicks: number
            uniqueApplyClickKeys: Set<string>
            ctaMap: Map<string, { ctaId: string; ctaLabel: string; totalClicks: number; uniqueKeys: Set<string> }>
        }

        const trackingMap = new Map<string, CampaignMetricBucket>()
        for (const ev of trackingEvents) {
            let bucket = trackingMap.get(ev.campaignId)
            if (!bucket) {
                bucket = {
                    totalOpens: 0,
                    uniqueOpenKeys: new Set(),
                    totalClicks: 0,
                    uniqueClickKeys: new Set(),
                    applyClicks: 0,
                    uniqueApplyClickKeys: new Set(),
                    ctaMap: new Map(),
                }
                trackingMap.set(ev.campaignId, bucket)
            }
            const rk = ev.recipientKey || ''
            if (ev.eventType === 'OPEN') {
                bucket.totalOpens++
                if (rk) bucket.uniqueOpenKeys.add(rk)
            } else if (ev.eventType === 'CLICK') {
                bucket.totalClicks++
                if (rk) bucket.uniqueClickKeys.add(rk)
            } else if (ev.eventType === 'APPLY_CLICK') {
                bucket.applyClicks++
                if (rk) bucket.uniqueApplyClickKeys.add(rk)
            }
            if ((ev.eventType === 'CLICK' || ev.eventType === 'APPLY_CLICK') && ev.ctaId) {
                let cEntry = bucket.ctaMap.get(ev.ctaId)
                if (!cEntry) {
                    cEntry = {
                        ctaId: ev.ctaId,
                        ctaLabel: ev.ctaLabel || ev.ctaId,
                        totalClicks: 0,
                        uniqueKeys: new Set(),
                    }
                    bucket.ctaMap.set(ev.ctaId, cEntry)
                }
                cEntry.totalClicks++
                if (rk) cEntry.uniqueKeys.add(rk)
            }
        }

        const appConvMap = new Map<string, number>()
        for (const row of appConvAgg) {
            if (row.bulkCampaignId) appConvMap.set(row.bulkCampaignId, row._count._all)
        }

        const enrichedCampaigns = campaigns.map((c) => {
            const b = trackingMap.get(c.id)
            const totalOpens = b?.totalOpens || 0
            const uniqueOpens = b?.uniqueOpenKeys.size || 0
            const totalClicks = b?.totalClicks || 0
            const uniqueClicks = b?.uniqueClickKeys.size || 0
            const applyClicks = b?.applyClicks || 0
            const uniqueApplyClicks = b?.uniqueApplyClickKeys.size || 0
            const attributedApplications = appConvMap.get(c.id) || 0
            const conversionRate =
                c.sentCount > 0 ? Number(((attributedApplications / c.sentCount) * 100).toFixed(2)) : 0
            const ctaBreakdown = b
                ? Array.from(b.ctaMap.values())
                    .map((entry) => ({
                        ctaId: entry.ctaId,
                        ctaLabel: entry.ctaLabel,
                        totalClicks: entry.totalClicks,
                        uniqueClicks: entry.uniqueKeys.size,
                        ctr: c.sentCount > 0 ? Number(((entry.uniqueKeys.size / c.sentCount) * 100).toFixed(2)) : 0,
                    }))
                    .sort((x, y) => y.totalClicks - x.totalClicks)
                : []

            return {
                ...c,
                jobTitle: c.jobId ? jobTitleMap.get(c.jobId) || null : null,
                analytics: {
                    totalOpens,
                    uniqueOpens,
                    totalClicks,
                    uniqueClicks,
                    applyClicks,
                    uniqueApplyClicks,
                    applications: attributedApplications,
                    attributedApplications,
                    conversionRate,
                    conversionDenominator: 'smtp_accepted',
                    ctaBreakdown,
                    // backward compatibility
                    opens: totalOpens,
                    clicks: totalClicks,
                },
            }
        })

        const stats: Record<string, number> = {}
        for (const row of statsRaw) {
            stats[row.status] = row._count._all
        }

        return NextResponse.json({
            logs,
            stats,
            campaigns: enrichedCampaigns,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        })
    } catch (error) {
        console.error('Get email logs error:', error)
        return NextResponse.json({ error: 'Failed to fetch email logs' }, { status: 500 })
    }
}

// POST /api/admin/email-logs - Retry failed notification(s) or bulk campaign
async function retryEmailLogsHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const { notificationId, bulkCampaignId, retryDue } = body

        if (notificationId) {
            const result = await attemptSendNotification(String(notificationId))
            return NextResponse.json({ result })
        }

        if (bulkCampaignId) {
            const result = await processBulkCampaignBatch(String(bulkCampaignId))
            return NextResponse.json({ result })
        }

        if (retryDue) {
            const result = await retryDueNotifications(25)
            return NextResponse.json({ result })
        }

        return NextResponse.json(
            { error: 'Specify notificationId, bulkCampaignId, or retryDue: true' },
            { status: 400 }
        )
    } catch (error) {
        console.error('Retry email error:', error)
        return NextResponse.json({ error: 'Failed to retry email delivery' }, { status: 500 })
    }
}

export const GET = requireRole([UserRole.ADMIN])(getEmailLogsHandler)
export const POST = requireRole([UserRole.ADMIN])(retryEmailLogsHandler)
