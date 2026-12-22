import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole, BulkCampaignStatus } from '@prisma/client'
import { checkRecipientEligibility } from '@/lib/recipient-eligibility'
import { z } from 'zod'

const createDraftSchema = z.object({
    jobId: z.string().min(1, 'Job ID is required'),
    recipients: z
        .array(
            z.object({
                id: z.string().min(1),
                source: z.enum(['REGISTERED', 'EXTERNAL']),
            })
        )
        .min(1, 'Select at least one candidate'),
})

// POST /api/admin/campaigns/draft
// Server-side bridge from Matching Results → existing Bulk Email Composer (no PII in URL query params).
async function createDraftHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const parsed = createDraftSchema.parse(body)

        const job = await prisma.job.findUnique({
            where: { id: parsed.jobId },
            include: {
                recruiter: { include: { recruiterProfile: true } },
            },
        })
        if (!job) {
            return NextResponse.json({ error: 'Job not found' }, { status: 404 })
        }

        const regIds = parsed.recipients.filter((r) => r.source === 'REGISTERED').map((r) => r.id)
        const extIds = parsed.recipients.filter((r) => r.source === 'EXTERNAL').map((r) => r.id)

        const [regUsers, extCandidates] = await Promise.all([
            regIds.length > 0
                ? prisma.user.findMany({
                    where: { id: { in: regIds }, role: UserRole.CANDIDATE },
                    select: {
                        id: true,
                        email: true,
                        candidateProfile: {
                            select: { firstName: true, lastName: true, city: true, location: true },
                        },
                    },
                })
                : Promise.resolve([]),
            extIds.length > 0
                ? prisma.externalCandidate.findMany({
                    where: { id: { in: extIds } },
                    select: {
                        id: true,
                        email: true,
                        fullName: true,
                        firstName: true,
                        lastName: true,
                        city: true,
                        location: true,
                    },
                })
                : Promise.resolve([]),
        ])

        // Deduplicate & revalidate eligibility
        const seen = new Set<string>()
        const eligibleRecipients: any[] = []
        const excludedRecipients: Array<{ email: string; reason: string; source: string }> = []

        const candidatesToCheck = [
            ...regUsers.map((u) => ({
                id: u.id,
                source: 'REGISTERED' as const,
                email: u.email.toLowerCase(),
                name: [u.candidateProfile?.firstName, u.candidateProfile?.lastName].filter(Boolean).join(' ').trim(),
                firstName: u.candidateProfile?.firstName || '',
                lastName: u.candidateProfile?.lastName || '',
            })),
            ...extCandidates.map((e) => ({
                id: e.id,
                source: 'EXTERNAL' as const,
                email: e.email.toLowerCase(),
                name: e.fullName || [e.firstName, e.lastName].filter(Boolean).join(' ').trim(),
                firstName: e.firstName || '',
                lastName: e.lastName || '',
            })),
        ]

        for (const cand of candidatesToCheck) {
            if (seen.has(cand.email)) continue
            seen.add(cand.email)
            const check = await checkRecipientEligibility(cand.email, { isTransactional: false })
            if (check.eligible) {
                eligibleRecipients.push(cand)
            } else {
                excludedRecipients.push({
                    email: cand.email,
                    source: cand.source,
                    reason: check.reason || 'INELIGIBLE',
                })
            }
        }

        const companyName = job.recruiter?.recruiterProfile?.companyName || 'Hirezium Partner'
        const defaultSubject = `New Opportunity: ${job.title} at ${companyName}`
        const defaultBody = `Hi {{name}},\n\nWe came across your profile and think you could be a great fit for the **${job.title}** role at **${companyName}**.\n\n- **Location:** {{jobLocation}}\n- **Experience:** {{experienceRequired}}\n- **Type:** {{jobType}}\n\nInterested? Review the role and apply directly here:\n[Apply Now]({{applyUrl}})\n\nBest regards,\nThe Hirezium Team`

        const draft = await prisma.bulkEmailCampaign.create({
            data: {
                createdById: request.user!.userId,
                jobId: job.id,
                subject: defaultSubject,
                bodyTemplate: defaultBody,
                isDraft: true,
                recipientSnapshot: {
                    eligible: eligibleRecipients,
                    excluded: excludedRecipients,
                },
                totalRecipients: candidatesToCheck.length,
                selectedCount: parsed.recipients.length,
                eligibleCount: eligibleRecipients.length,
                excludedCount: excludedRecipients.length,
                status: BulkCampaignStatus.PENDING,
            },
        })

        return NextResponse.json(
            {
                draftId: draft.id,
                eligibleCount: eligibleRecipients.length,
                excludedCount: excludedRecipients.length,
                redirectUrl: `/dashboard/admin/email?draftId=${draft.id}`,
            },
            { status: 201 }
        )
    } catch (error: any) {
        if (error.name === 'ZodError') {
            return NextResponse.json({ error: error.issues?.[0]?.message || 'Invalid input' }, { status: 400 })
        }
        console.error('Create campaign draft error:', error)
        return NextResponse.json({ error: 'Failed to create campaign draft' }, { status: 500 })
    }
}

// GET /api/admin/campaigns/draft?id=...
async function getDraftHandler(request: AuthenticatedRequest) {
    try {
        const { searchParams } = new URL(request.url)
        const id = searchParams.get('id')?.trim()
        if (!id) {
            return NextResponse.json({ error: 'Draft ID is required' }, { status: 400 })
        }

        const draft = await prisma.bulkEmailCampaign.findUnique({ where: { id } })
        if (!draft || !draft.isDraft) {
            return NextResponse.json({ error: 'Draft not found' }, { status: 404 })
        }

        const job = draft.jobId
            ? await prisma.job.findUnique({
                where: { id: draft.jobId },
                include: { recruiter: { include: { recruiterProfile: true } } },
            })
            : null

        return NextResponse.json({
            draft,
            job: job
                ? {
                    id: job.id,
                    title: job.title,
                    companyName: job.recruiter?.recruiterProfile?.companyName || 'Hirezium Partner',
                    location: job.location,
                    jobType: job.jobType,
                    experience: job.experience,
                    description: job.description,
                }
                : null,
        })
    } catch (error) {
        console.error('Get campaign draft error:', error)
        return NextResponse.json({ error: 'Failed to load campaign draft' }, { status: 500 })
    }
}

export const POST = requireRole([UserRole.ADMIN])(createDraftHandler)
export const GET = requireRole([UserRole.ADMIN])(getDraftHandler)
