import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, requireAuth, AuthenticatedRequest } from '@/lib/middleware'
import { applicationSchema } from '@/lib/validation'
import { UserRole, ApplicationStatus } from '@prisma/client'
import { verifyTrackingToken } from '@/lib/tracking-token'
import {
    buildExperienceFilter,
    buildCandidateTypeFilter,
    buildUniqueLocations,
    UNSPECIFIED_LOCATION_VALUE,
} from '@/lib/applicant-filters'

export const dynamic = 'force-dynamic'

// GET /api/applications - List applications (role-based with backend filters & pagination)
async function getApplicationsHandler(request: AuthenticatedRequest) {
    try {
        if (!request.user) {
            return NextResponse.json({ error: 'Unauthorized - No valid session' }, { status: 401 })
        }

        const { searchParams } = new URL(request.url)
        const jobId = searchParams.get('jobId')
        const recruiterIdParam = searchParams.get('recruiterId')
        const status = searchParams.get('status')
        const location = searchParams.get('location')
        const experience = searchParams.get('experience')
        const candidateType = searchParams.get('candidateType')
        const search = searchParams.get('search')
        const fromDate = searchParams.get('fromDate')
        const toDate = searchParams.get('toDate')
        const pageParam = searchParams.get('page')
        const limitParam = searchParams.get('limit')

        // Base scope (role-based access control — always enforced)
        const scopeWhere: any = {}
        if (request.user.role === UserRole.CANDIDATE) {
            scopeWhere.candidateId = request.user.userId
        } else if (request.user.role === UserRole.RECRUITER) {
            scopeWhere.job = {
                recruiterId: request.user.userId,
            }
        } else if (
            request.user.role === UserRole.ADMIN &&
            recruiterIdParam &&
            recruiterIdParam !== 'all' &&
            recruiterIdParam !== 'ALL' &&
            recruiterIdParam.trim() !== ''
        ) {
            scopeWhere.job = {
                recruiterId: recruiterIdParam.trim(),
            }
        }

        const andConditions: any[] = []
        if (Object.keys(scopeWhere).length > 0) {
            andConditions.push(scopeWhere)
        }

        // Job filter
        if (jobId && jobId !== 'all' && jobId !== 'ALL' && jobId.trim() !== '') {
            andConditions.push({ jobId: jobId.trim() })
        }

        // Status filter
        if (status && status !== 'all' && status !== 'ALL' && status.trim() !== '') {
            const trimmed = status.trim().toUpperCase()
            if (Object.values(ApplicationStatus).includes(trimmed as any)) {
                andConditions.push({ status: trimmed as ApplicationStatus })
            }
        }

        // Date range filter
        if (fromDate && fromDate.trim() !== '') {
            const start = new Date(fromDate)
            if (!isNaN(start.getTime())) {
                andConditions.push({ appliedAt: { gte: start } })
            }
        }
        if (toDate && toDate.trim() !== '') {
            const end = new Date(toDate)
            if (!isNaN(end.getTime())) {
                end.setHours(23, 59, 59, 999)
                andConditions.push({ appliedAt: { lte: end } })
            }
        }

        // Location filter (city-based & legacy location field)
        if (location && location !== 'all' && location !== 'ALL' && location.trim() !== '') {
            const locVal = location.trim()
            if (locVal === UNSPECIFIED_LOCATION_VALUE) {
                andConditions.push({
                    candidate: {
                        OR: [
                            { candidateProfile: { is: null } },
                            {
                                candidateProfile: {
                                    AND: [
                                        { OR: [{ city: null }, { city: '' }] },
                                        { OR: [{ location: null }, { location: '' }] },
                                    ],
                                },
                            },
                        ],
                    },
                })
            } else {
                andConditions.push({
                    candidate: {
                        candidateProfile: {
                            OR: [
                                { city: { equals: locVal, mode: 'insensitive' } },
                                { city: { contains: locVal, mode: 'insensitive' } },
                                { location: { contains: locVal, mode: 'insensitive' } },
                                { state: { contains: locVal, mode: 'insensitive' } },
                            ],
                        },
                    },
                })
            }
        }

        // Experience range filter (strictly non-overlapping, never treats null as 0)
        const expFilter = buildExperienceFilter(experience)
        if (expFilter) {
            if ('equals' in expFilter && expFilter.equals === null) {
                andConditions.push({
                    candidate: {
                        OR: [
                            { candidateProfile: { is: null } },
                            { candidateProfile: { experience: null } },
                        ],
                    },
                })
            } else {
                andConditions.push({
                    candidate: {
                        candidateProfile: {
                            experience: expFilter,
                        },
                    },
                })
            }
        }

        // Candidate Type filter (Freshers = strictly 0, Experienced = strictly > 0)
        const typeFilter = buildCandidateTypeFilter(candidateType)
        if (typeFilter) {
            andConditions.push({
                candidate: {
                    candidateProfile: {
                        experience: typeFilter,
                    },
                },
            })
        }

        // Search filter (name, email, phone, job title, company name)
        if (search && search.trim() !== '') {
            const q = search.trim()
            andConditions.push({
                OR: [
                    { candidate: { email: { contains: q, mode: 'insensitive' } } },
                    { candidate: { candidateProfile: { firstName: { contains: q, mode: 'insensitive' } } } },
                    { candidate: { candidateProfile: { lastName: { contains: q, mode: 'insensitive' } } } },
                    { candidate: { candidateProfile: { phone: { contains: q, mode: 'insensitive' } } } },
                    { job: { title: { contains: q, mode: 'insensitive' } } },
                    { job: { recruiter: { recruiterProfile: { companyName: { contains: q, mode: 'insensitive' } } } } },
                ],
            })
        }

        const where: any = andConditions.length > 0 ? { AND: andConditions } : {}

        const usePagination = Boolean(pageParam || limitParam)
        const page = Math.max(1, parseInt(pageParam || '1', 10) || 1)
        const limit = Math.min(200, Math.max(1, parseInt(limitParam || '50', 10) || 50))

        const isStaff = request.user.role === UserRole.ADMIN || request.user.role === UserRole.RECRUITER

        const [applications, totalFiltered, scopedLocationRows, totalUnfiltered] = await Promise.all([
            prisma.application.findMany({
                where,
                include: {
                    job: {
                        include: {
                            recruiter: {
                                include: {
                                    recruiterProfile: true,
                                },
                            },
                        },
                    },
                    candidate: {
                        select: {
                            id: true,
                            email: true,
                            role: true,
                            candidateProfile: {
                                select: {
                                    id: true,
                                    firstName: true,
                                    lastName: true,
                                    phone: true,
                                    location: true,
                                    city: true,
                                    state: true,
                                    country: true,
                                    experience: true,
                                    skills: true,
                                    resumeUrl: true,
                                    resumePublicId: true,
                                    currentCompany: true,
                                    currentRole: true,
                                    noticePeriod: true,
                                    expectedCtc: true,
                                    profileCompletion: true,
                                    languages: true,
                                },
                            },
                        },
                    },
                    statusHistory: {
                        orderBy: { createdAt: 'asc' },
                    },
                    interviews: {
                        orderBy: { interviewDate: 'asc' },
                    },
                },
                orderBy: { appliedAt: 'desc' },
                ...(usePagination ? { skip: (page - 1) * limit, take: limit } : {}),
            }),
            prisma.application.count({ where }),
            isStaff
                ? prisma.application.findMany({
                    where: scopeWhere,
                    select: {
                        candidate: {
                            select: {
                                candidateProfile: {
                                    select: { city: true, location: true },
                                },
                            },
                        },
                    },
                })
                : Promise.resolve([]),
            isStaff ? prisma.application.count({ where: scopeWhere }) : Promise.resolve(0),
        ])

        const { locations: availableLocations, hasUnspecified: hasUnspecifiedLocation } =
            buildUniqueLocations(scopedLocationRows.map((r) => r.candidate?.candidateProfile))

        return NextResponse.json({
            applications,
            success: true,
            totalFiltered,
            totalCount: isStaff ? totalUnfiltered : totalFiltered,
            availableLocations,
            hasUnspecifiedLocation,
            ...(usePagination && {
                pagination: {
                    page,
                    limit,
                    total: totalFiltered,
                    totalPages: Math.ceil(totalFiltered / limit),
                },
            }),
        })
    } catch (error: any) {
        console.error('Get applications error:', error)
        return NextResponse.json(
            { error: 'Failed to fetch applications', details: error.message },
            { status: 500 }
        )
    }
}

// POST /api/applications - Apply to job (Candidate or Admin)
async function createApplicationHandler(request: AuthenticatedRequest) {
    try {
        if (!request.user) {
            return NextResponse.json({ error: 'Unauthorized - No valid session' }, { status: 401 })
        }

        const body = await request.json()

        // Validate input
        const validatedData = applicationSchema.parse(body)

        // Check if job exists and is active
        const job = await prisma.job.findUnique({
            where: { id: validatedData.jobId },
        })

        if (!job) {
            return NextResponse.json(
                { error: 'Job not found' },
                { status: 404 }
            )
        }

        if (!job.isActive || job.archivedAt) {
            return NextResponse.json(
                { error: 'This job is no longer accepting applications' },
                { status: 400 }
            )
        }

        if (job.deadline && new Date(job.deadline).getTime() < Date.now()) {
            return NextResponse.json(
                { error: 'The application deadline for this job has passed' },
                { status: 400 }
            )
        }

        // Check if candidate already applied
        const existingApplication = await prisma.application.findUnique({
            where: {
                jobId_candidateId: {
                    jobId: validatedData.jobId,
                    candidateId: request.user.userId,
                },
            },
        })

        if (existingApplication) {
            return NextResponse.json(
                { error: 'You have already applied to this job' },
                { status: 400 }
            )
        }

        // Get candidate's resume from profile if not provided in form
        let resumeUrl = validatedData.resumeUrl || undefined
        let resumePublicId = validatedData.resumePublicId || undefined

        if (!resumeUrl || !resumePublicId) {
            const profile = await prisma.candidateProfile.findUnique({
                where: { userId: request.user.userId },
            })
            if (!resumeUrl) resumeUrl = profile?.resumeUrl || undefined
            if (!resumePublicId) resumePublicId = profile?.resumePublicId || undefined
        }

        const { utmSource, utmMedium, utmCampaign, consentGiven = true } = body

        // Authoritative server-side attribution precedence:
        // 1. Valid HMAC-signed attribution cookie (hz_campaign_attr) matching campaign (+ job if scoped)
        // 2. Explicit non-default UTM params (validated against BulkEmailCampaign if utmCampaign set)
        // 3. 'Direct Portal' fallback ONLY when neither exists
        let attrCampaignId: string | null = null
        let attrRecipientKey: string | null = null
        let attrSource: string | null = null
        let attrMedium: string | null = null
        let attrCampaign: string | null = null
        let shouldClearAttrCookie = false

        const rawCookie = request.cookies.get('hz_campaign_attr')?.value
        if (rawCookie) {
            const cookiePayload = verifyTrackingToken(rawCookie, {
                expectedPurposes: ['ATTR'],
            })
            if (cookiePayload) {
                const validCampaign = await prisma.bulkEmailCampaign.findUnique({
                    where: { id: cookiePayload.c },
                    select: { id: true, jobId: true },
                })
                // Only apply attribution if campaign exists AND job matches (when campaign is job-scoped)
                const jobMatches =
                    !validCampaign?.jobId || validCampaign.jobId === validatedData.jobId
                if (validCampaign && jobMatches) {
                    attrCampaignId = validCampaign.id
                    attrRecipientKey = cookiePayload.r.slice(0, 32)
                    attrSource = cookiePayload.s || 'email_campaign'
                    attrMedium = 'email'
                    attrCampaign = validCampaign.id
                    shouldClearAttrCookie = true
                }
            }
        }

        if (!attrCampaignId) {
            const explicitSource =
                utmSource && String(utmSource).trim() && String(utmSource).trim() !== 'Direct Portal'
                    ? String(utmSource).trim().substring(0, 50)
                    : null
            const explicitMedium =
                utmMedium && String(utmMedium).trim()
                    ? String(utmMedium).trim().substring(0, 50)
                    : null
            const explicitCampaign =
                utmCampaign && String(utmCampaign).trim()
                    ? String(utmCampaign).trim().substring(0, 50)
                    : null

            if (explicitCampaign) {
                const validCampaign = await prisma.bulkEmailCampaign.findUnique({
                    where: { id: explicitCampaign },
                    select: { id: true, jobId: true },
                })
                if (validCampaign && (!validCampaign.jobId || validCampaign.jobId === validatedData.jobId)) {
                    attrCampaignId = validCampaign.id
                }
            }

            attrSource = explicitSource || 'Direct Portal'
            attrMedium = explicitMedium
            attrCampaign = explicitCampaign
        }

        // Atomic transaction: create Application + idempotent APPLICATION_CONVERSION event together
        const application = await prisma.$transaction(async (tx) => {
            const created = await tx.application.create({
                data: {
                    jobId: validatedData.jobId,
                    candidateId: request.user!.userId,
                    coverLetter: validatedData.coverLetter || null,
                    resumeUrl: resumeUrl || null,
                    resumePublicId: resumePublicId || null,
                    status: ApplicationStatus.NEW,
                    utmSource: attrSource,
                    utmMedium: attrMedium,
                    utmCampaign: attrCampaign,
                    bulkCampaignId: attrCampaignId,
                    consentGiven: Boolean(consentGiven),
                    statusHistory: {
                        create: {
                            status: ApplicationStatus.NEW,
                            stageName: 'Applied',
                            notes: 'Application submitted successfully',
                            changedBy: 'Candidate',
                        },
                    },
                },
                include: {
                    job: {
                        include: {
                            recruiter: {
                                include: {
                                    recruiterProfile: true,
                                },
                            },
                        },
                    },
                    candidate: {
                        include: {
                            candidateProfile: true,
                        },
                    },
                    statusHistory: {
                        orderBy: { createdAt: 'asc' },
                    },
                },
            })

            if (attrCampaignId) {
                const convKey = attrRecipientKey || created.id
                const existingConv = await tx.campaignTrackingEvent.findFirst({
                    where: {
                        campaignId: attrCampaignId,
                        jobId: validatedData.jobId,
                        recipientKey: convKey,
                        eventType: 'APPLICATION_CONVERSION',
                    },
                    select: { id: true },
                })
                if (!existingConv) {
                    await tx.campaignTrackingEvent.create({
                        data: {
                            campaignId: attrCampaignId,
                            jobId: validatedData.jobId,
                            recipientKey: convKey,
                            eventType: 'APPLICATION_CONVERSION',
                            targetUrl: `/jobs/${validatedData.jobId}`,
                        },
                    })
                }
            }

            return created
        })

        // Send application received email via outbox (never fails application creation)
        try {
            const { sendApplicationReceivedEmail } = await import('@/lib/email')
            const candidateName = application.candidate.candidateProfile
                ? `${application.candidate.candidateProfile.firstName || ''} ${application.candidate.candidateProfile.lastName || ''}`.trim() || 'Candidate'
                : 'Candidate'
            const companyName = application.job.recruiter.recruiterProfile?.companyName || 'the company'

            await sendApplicationReceivedEmail(
                application.candidate.email,
                candidateName,
                application.job.title,
                companyName,
                application.id
            )
        } catch (emailError) {
            console.error('Failed to queue/send application received email:', emailError)
        }

        const response = NextResponse.json(
            {
                message: 'Application submitted successfully',
                application,
                success: true,
            },
            { status: 201 }
        )

        // Clear attribution cookie ONLY after successful conversion for the matching campaign/job
        if (shouldClearAttrCookie) {
            response.cookies.set('hz_campaign_attr', '', {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                maxAge: 0,
                path: '/',
            })
        }

        return response
    } catch (error: any) {
        console.error('Create application error:', error)

        if (error.code === 'P2002') {
            return NextResponse.json(
                { error: 'You have already applied to this job' },
                { status: 409 }
            )
        }

        if (error.name === 'ZodError') {
            return NextResponse.json(
                { error: 'Invalid input', details: error.issues },
                { status: 400 }
            )
        }

        return NextResponse.json(
            { error: 'Failed to submit application', details: error.message },
            { status: 500 }
        )
    }
}

export const GET = requireAuth(getApplicationsHandler)
export const POST = requireRole([UserRole.CANDIDATE, UserRole.ADMIN])(createApplicationHandler)
