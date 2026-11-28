import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, requireAuth, AuthenticatedRequest } from '@/lib/middleware'
import { applicationSchema } from '@/lib/validation'
import { UserRole, ApplicationStatus } from '@prisma/client'

export const dynamic = 'force-dynamic'

// GET /api/applications - List applications (role-based)
async function getApplicationsHandler(request: AuthenticatedRequest) {
    try {
        if (!request.user) {
            return NextResponse.json({ error: 'Unauthorized - No valid session' }, { status: 401 })
        }

        const { searchParams } = new URL(request.url)
        const jobId = searchParams.get('jobId')
        const status = searchParams.get('status')

        const where: any = {}

        // Role-based filtering
        if (request.user.role === UserRole.CANDIDATE) {
            where.candidateId = request.user.userId
        } else if (request.user.role === UserRole.RECRUITER) {
            // Recruiters see applications for their jobs
            where.job = {
                recruiterId: request.user.userId,
            }
        }
        // Admins see all applications (no default role filter)

        // Ignore 'all' or empty filter values to prevent Prisma validation errors
        if (jobId && jobId !== 'all' && jobId !== 'ALL' && jobId.trim() !== '') {
            where.jobId = jobId.trim()
        }

        if (status && status !== 'all' && status !== 'ALL' && status.trim() !== '') {
            const trimmed = status.trim().toUpperCase()
            if (Object.values(ApplicationStatus).includes(trimmed as any)) {
                where.status = trimmed as ApplicationStatus
            }
        }

        const applications = await prisma.application.findMany({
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
                    include: {
                        candidateProfile: true,
                    },
                },
                statusHistory: {
                    orderBy: { createdAt: 'asc' },
                },
            },
            orderBy: { appliedAt: 'desc' },
        })

        return NextResponse.json({ applications, success: true })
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

        if (!job.isActive) {
            return NextResponse.json(
                { error: 'This job is no longer accepting applications' },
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

        // Create application with initial history milestone
        const application = await prisma.application.create({
            data: {
                jobId: validatedData.jobId,
                candidateId: request.user.userId,
                coverLetter: validatedData.coverLetter || null,
                resumeUrl: resumeUrl || null,
                resumePublicId: resumePublicId || null,
                status: ApplicationStatus.NEW,
                utmSource: utmSource ? String(utmSource).substring(0, 50) : null,
                utmMedium: utmMedium ? String(utmMedium).substring(0, 50) : null,
                utmCampaign: utmCampaign ? String(utmCampaign).substring(0, 50) : null,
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

        // Send application received email asynchronously
        try {
            const { sendApplicationReceivedEmail } = await import('@/lib/email')
            const candidateName = application.candidate.candidateProfile
                ? `${application.candidate.candidateProfile.firstName} ${application.candidate.candidateProfile.lastName}`.trim()
                : 'Candidate'
            const companyName = application.job.recruiter.recruiterProfile?.companyName || 'the company'

            await sendApplicationReceivedEmail(
                application.candidate.email,
                candidateName,
                application.job.title,
                companyName
            )
        } catch (emailError) {
            console.error('Failed to send application received email:', emailError)
        }

        return NextResponse.json(
            {
                message: 'Application submitted successfully',
                application,
                success: true,
            },
            { status: 201 }
        )
    } catch (error: any) {
        console.error('Create application error:', error)

        if (error.name === 'ZodError') {
            return NextResponse.json(
                { error: 'Invalid input', details: error.errors },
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
