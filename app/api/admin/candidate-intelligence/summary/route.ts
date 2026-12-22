import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole } from '@prisma/client'

export const dynamic = 'force-dynamic'

// GET /api/admin/candidate-intelligence/summary
// Admin-only real database metrics for the Candidate Intelligence Hub.
// Metrics not yet persisted in DB are returned as null (never fabricated).
async function getSummaryHandler(_request: AuthenticatedRequest) {
    try {
        const [
            totalExternalCandidates,
            totalRegisteredCandidates,
            importedAgg,
            availableJobOpenings,
            totalCampaigns,
            totalEmailNotifications,
            externalLinkedCount,
            externalPendingCount,
            importBatchCount,
            campaignApplicationsCount,
            clickEventsCount,
            applyClickEventsCount,
            openEventsCount,
        ] = await Promise.all([
            prisma.externalCandidate.count(),
            prisma.user.count({ where: { role: UserRole.CANDIDATE } }),
            prisma.externalCandidateImportBatch.aggregate({
                _sum: { insertedCount: true },
            }),
            prisma.job.count({ where: { isActive: true } }),
            prisma.bulkEmailCampaign.count({ where: { isDraft: false } }),
            prisma.emailNotification.count({ where: { eventType: 'BULK_EMAIL' } }),
            prisma.externalCandidate.count({ where: { status: 'REGISTERED' } }),
            prisma.externalCandidate.count({ where: { status: 'LINK_PENDING' } }),
            prisma.externalCandidateImportBatch.count(),
            prisma.application.count({ where: { bulkCampaignId: { not: null } } }),
            prisma.campaignTrackingEvent.count({ where: { eventType: 'CLICK' } }),
            prisma.campaignTrackingEvent.count({ where: { eventType: 'APPLY_CLICK' } }),
            prisma.campaignTrackingEvent.count({ where: { eventType: 'OPEN' } }),
        ])

        return NextResponse.json({
            metrics: {
                totalExternalCandidates,
                totalRegisteredCandidates,
                totalCandidatesImported: importedAgg._sum.insertedCount ?? 0,
                availableJobOpenings,
                candidatesMatched: null, // Computed on-demand per job; not persisted yet
                totalCampaigns,
                applicationsGeneratedThroughCampaigns: campaignApplicationsCount,
                totalEmailNotifications,
                externalLinkedCount,
                externalPendingCount,
                importBatchCount,
                clickEventsCount,
                applyClickEventsCount,
                openEventsCount,
            },
        })
    } catch (error) {
        console.error('Candidate Intelligence Hub summary error:', error)
        return NextResponse.json(
            { error: 'Failed to load hub metrics' },
            { status: 500 }
        )
    }
}

export const GET = requireRole([UserRole.ADMIN])(getSummaryHandler)
