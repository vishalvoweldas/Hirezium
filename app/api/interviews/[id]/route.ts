import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole, InterviewMode, InterviewStatus, ApplicationStatus } from '@prisma/client'
import { sendInterviewNotificationEmail } from '@/lib/email'
import { z } from 'zod'

const updateInterviewSchema = z.object({
    action: z.enum(['RESCHEDULE', 'CANCEL', 'COMPLETE']),
    roundName: z.string().optional(),
    interviewDate: z.string().optional(),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    timeZone: z.string().optional(),
    mode: z.nativeEnum(InterviewMode).optional(),
    meetingLinkOrLocation: z.string().optional().nullable(),
    instructions: z.string().optional().nullable(),
    cancellationReason: z.string().optional().nullable(),
})

async function updateInterviewHandler(
    request: AuthenticatedRequest,
    context?: any
) {
    try {
        const resolvedParams = await Promise.resolve(context?.params || context)
        const id = resolvedParams?.id
        if (!id) {
            return NextResponse.json({ error: 'Interview ID is required' }, { status: 400 })
        }

        const body = await request.json()
        const data = updateInterviewSchema.parse(body)

        const existing = await prisma.interviewSchedule.findUnique({
            where: { id },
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
        })

        if (!existing) {
            return NextResponse.json({ error: 'Interview not found' }, { status: 404 })
        }

        if (
            request.user!.role !== UserRole.ADMIN &&
            existing.application.job.recruiterId !== request.user!.userId
        ) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }

        const companyName = existing.application.job.recruiter.recruiterProfile?.companyName || 'Recruitment Team'
        const actorDisplay = request.user!.role === UserRole.ADMIN
            ? 'Hirezium Admin'
            : `${companyName} Recruitment Team`

        let nextStatus: InterviewStatus = existing.status
        if (data.action === 'RESCHEDULE') nextStatus = InterviewStatus.RESCHEDULED
        if (data.action === 'CANCEL') nextStatus = InterviewStatus.CANCELLED
        if (data.action === 'COMPLETE') nextStatus = InterviewStatus.COMPLETED

        const parsedDate = data.interviewDate ? new Date(data.interviewDate) : existing.interviewDate
        if (isNaN(parsedDate.getTime())) {
            return NextResponse.json({ error: 'Invalid interview date' }, { status: 400 })
        }

        const updated = await prisma.$transaction(async (tx) => {
            const iv = await tx.interviewSchedule.update({
                where: { id },
                data: {
                    status: nextStatus,
                    roundName: data.roundName?.trim() || existing.roundName,
                    interviewDate: parsedDate,
                    startTime: data.startTime?.trim() || existing.startTime,
                    endTime: data.endTime?.trim() || existing.endTime,
                    timeZone: data.timeZone?.trim() || existing.timeZone,
                    mode: data.mode || existing.mode,
                    meetingLinkOrLocation: data.meetingLinkOrLocation !== undefined ? data.meetingLinkOrLocation : existing.meetingLinkOrLocation,
                    instructions: data.instructions !== undefined ? data.instructions : existing.instructions,
                    cancellationReason: data.cancellationReason !== undefined ? data.cancellationReason : existing.cancellationReason,
                },
            })

            await tx.applicationStatusHistory.create({
                data: {
                    applicationId: existing.applicationId,
                    status: existing.application.status || ApplicationStatus.INTERVIEW,
                    stageName: 'Interview',
                    notes:
                        data.action === 'CANCEL'
                            ? `Interview (${iv.roundName}) cancelled${iv.cancellationReason ? `: ${iv.cancellationReason}` : ''}`
                            : data.action === 'RESCHEDULE'
                                ? `Interview (${iv.roundName}) rescheduled to ${parsedDate.toDateString()} (${iv.startTime}–${iv.endTime} ${iv.timeZone})`
                                : `Interview (${iv.roundName}) marked completed`,
                    changedBy: actorDisplay,
                },
            })

            return iv
        })

        let emailSent = false
        if (data.action === 'RESCHEDULE' || data.action === 'CANCEL') {
            const candidateName = existing.application.candidate.candidateProfile
                ? `${existing.application.candidate.candidateProfile.firstName || ''} ${existing.application.candidate.candidateProfile.lastName || ''}`.trim() || 'Candidate'
                : 'Candidate'

            const emailResult = await sendInterviewNotificationEmail({
                to: existing.application.candidate.email,
                action: data.action === 'RESCHEDULE' ? 'RESCHEDULED' : 'CANCELLED',
                candidateName,
                jobTitle: existing.application.job.title,
                companyName,
                roundName: updated.roundName,
                interviewDate: parsedDate.toDateString(),
                startTime: updated.startTime,
                endTime: updated.endTime,
                timeZone: updated.timeZone,
                mode: updated.mode,
                meetingLinkOrLocation: updated.meetingLinkOrLocation,
                instructions: updated.instructions,
                cancellationReason: updated.cancellationReason,
                applicationId: existing.applicationId,
                interviewId: updated.id,
            })
            emailSent = emailResult.accepted
        }

        return NextResponse.json({
            message: `Interview ${data.action.toLowerCase()}d successfully`,
            interview: updated,
            emailSent,
        })
    } catch (error: any) {
        console.error('Update interview error:', error)
        if (error.name === 'ZodError') {
            return NextResponse.json({ error: error.issues?.[0]?.message || 'Invalid input' }, { status: 400 })
        }
        return NextResponse.json({ error: 'Failed to update interview' }, { status: 500 })
    }
}

export const PATCH = requireRole([UserRole.RECRUITER, UserRole.ADMIN])(updateInterviewHandler)
