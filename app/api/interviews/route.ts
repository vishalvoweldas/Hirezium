import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireAuth, requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole, ApplicationStatus, InterviewMode, InterviewStatus } from '@prisma/client'
import { sendInterviewNotificationEmail } from '@/lib/email'
import { z } from 'zod'

const createInterviewSchema = z.object({
    applicationId: z.string().min(1, 'Application ID is required'),
    roundName: z.string().min(2, 'Interview round name is required'),
    interviewDate: z.string().min(1, 'Interview date is required'),
    startTime: z.string().min(1, 'Start time is required'),
    endTime: z.string().min(1, 'End time is required'),
    timeZone: z.string().default('Asia/Kolkata'),
    mode: z.nativeEnum(InterviewMode).default(InterviewMode.ONLINE),
    meetingLinkOrLocation: z.string().optional().nullable(),
    instructions: z.string().optional().nullable(),
})

// GET /api/interviews - List interviews scoped to user role
async function getInterviewsHandler(request: AuthenticatedRequest) {
    try {
        const user = request.user!
        const where: any = {}

        if (user.role === UserRole.CANDIDATE) {
            where.application = { candidateId: user.userId }
        } else if (user.role === UserRole.RECRUITER) {
            where.application = { job: { recruiterId: user.userId } }
        }

        const interviews = await prisma.interviewSchedule.findMany({
            where,
            include: {
                application: {
                    include: {
                        job: {
                            include: {
                                recruiter: { include: { recruiterProfile: true } },
                            },
                        },
                        candidate: {
                            include: { candidateProfile: true },
                        },
                    },
                },
            },
            orderBy: { interviewDate: 'asc' },
        })

        return NextResponse.json({ interviews })
    } catch (error) {
        console.error('Get interviews error:', error)
        return NextResponse.json({ error: 'Failed to fetch interviews' }, { status: 500 })
    }
}

// POST /api/interviews - Schedule a structured interview (Recruiter/Admin)
async function createInterviewHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const data = createInterviewSchema.parse(body)

        const application = await prisma.application.findUnique({
            where: { id: data.applicationId },
            include: {
                job: {
                    include: {
                        recruiter: { include: { recruiterProfile: true } },
                    },
                },
                candidate: {
                    include: { candidateProfile: true },
                },
            },
        })

        if (!application) {
            return NextResponse.json({ error: 'Application not found' }, { status: 404 })
        }

        if (
            request.user!.role !== UserRole.ADMIN &&
            application.job.recruiterId !== request.user!.userId
        ) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }

        const parsedDate = new Date(data.interviewDate)
        if (isNaN(parsedDate.getTime())) {
            return NextResponse.json({ error: 'Invalid interview date' }, { status: 400 })
        }

        const companyName = application.job.recruiter.recruiterProfile?.companyName || 'Recruitment Team'
        const actorDisplay = request.user!.role === UserRole.ADMIN
            ? 'Hirezium Admin'
            : `${companyName} Recruitment Team`

        const interview = await prisma.$transaction(async (tx) => {
            const created = await tx.interviewSchedule.create({
                data: {
                    applicationId: application.id,
                    roundName: data.roundName.trim(),
                    interviewDate: parsedDate,
                    startTime: data.startTime.trim(),
                    endTime: data.endTime.trim(),
                    timeZone: data.timeZone.trim(),
                    mode: data.mode,
                    meetingLinkOrLocation: data.meetingLinkOrLocation?.trim() || null,
                    instructions: data.instructions?.trim() || null,
                    status: InterviewStatus.SCHEDULED,
                    scheduledById: request.user!.userId,
                },
            })

            await tx.application.update({
                where: { id: application.id },
                data: { status: ApplicationStatus.INTERVIEW },
            })

            await tx.applicationStatusHistory.create({
                data: {
                    applicationId: application.id,
                    status: ApplicationStatus.INTERVIEW,
                    stageName: 'Interview',
                    notes: `${data.roundName} scheduled for ${parsedDate.toDateString()} (${data.startTime}–${data.endTime} ${data.timeZone})`,
                    changedBy: actorDisplay,
                },
            })

            return created
        })

        const candidateName = application.candidate.candidateProfile
            ? `${application.candidate.candidateProfile.firstName || ''} ${application.candidate.candidateProfile.lastName || ''}`.trim() || 'Candidate'
            : 'Candidate'

        const emailResult = await sendInterviewNotificationEmail({
            to: application.candidate.email,
            action: 'SCHEDULED',
            candidateName,
            jobTitle: application.job.title,
            companyName,
            roundName: interview.roundName,
            interviewDate: parsedDate.toDateString(),
            startTime: interview.startTime,
            endTime: interview.endTime,
            timeZone: interview.timeZone,
            mode: interview.mode,
            meetingLinkOrLocation: interview.meetingLinkOrLocation,
            instructions: interview.instructions,
            applicationId: application.id,
            interviewId: interview.id,
        })

        return NextResponse.json({
            message: 'Interview scheduled successfully',
            interview,
            emailSent: emailResult.accepted,
        }, { status: 201 })
    } catch (error: any) {
        console.error('Create interview error:', error)
        if (error.name === 'ZodError') {
            return NextResponse.json({ error: error.issues?.[0]?.message || 'Invalid input' }, { status: 400 })
        }
        return NextResponse.json({ error: 'Failed to schedule interview' }, { status: 500 })
    }
}

export const GET = requireAuth(getInterviewsHandler)
export const POST = requireRole([UserRole.RECRUITER, UserRole.ADMIN])(createInterviewHandler)
