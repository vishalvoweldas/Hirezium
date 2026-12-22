import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, requireAuth, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole, ApplicationStatus } from '@prisma/client'
import { getStageLabel } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/**
 * Safely resolves the dynamic `id` parameter from Next.js route context across Next 14/15
 */
async function resolveParamId(context: any): Promise<string | null> {
    if (!context) return null
    const raw = context.params ? context.params : context
    const resolved = await Promise.resolve(raw)
    return resolved?.id || null
}

// GET /api/applications/[id] - Get single application details
async function getApplicationHandler(
    request: AuthenticatedRequest,
    context?: any
) {
    try {
        if (!request.user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const id = await resolveParamId(context)
        if (!id) {
            return NextResponse.json({ error: 'Application ID is required' }, { status: 400 })
        }

        const application = await prisma.application.findUnique({
            where: { id },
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
                interviews: {
                    orderBy: { interviewDate: 'asc' },
                },
            },
        })

        if (!application) {
            return NextResponse.json({ error: 'Application not found' }, { status: 404 })
        }

        // Permission check: candidate owner, job recruiter, or admin
        const isCandidateOwner = application.candidateId === request.user.userId
        const isJobRecruiter = application.job.recruiterId === request.user.userId
        const isAdmin = request.user.role === UserRole.ADMIN

        if (!isCandidateOwner && !isJobRecruiter && !isAdmin) {
            return NextResponse.json(
                { error: 'Forbidden - You do not have permission to view this application' },
                { status: 403 }
            )
        }

        return NextResponse.json({ application, success: true })
    } catch (error: any) {
        console.error('Get application by ID error:', error)
        return NextResponse.json(
            { error: 'Failed to fetch application', details: error.message },
            { status: 500 }
        )
    }
}

// PUT /api/applications/[id] - Update application status/notes (Recruiter/Admin)
async function updateApplicationHandler(
    request: AuthenticatedRequest,
    context?: any
) {
    try {
        if (!request.user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const id = await resolveParamId(context)
        if (!id) {
            return NextResponse.json({ error: 'Application ID is required' }, { status: 400 })
        }

        const body = await request.json()
        const { status, notes, sendUpdateEmail } = body

        // Check if application exists
        const application = await prisma.application.findUnique({
            where: { id },
            include: {
                job: {
                    include: {
                        recruiter: { include: { recruiterProfile: true } },
                    },
                },
            },
        })

        if (!application) {
            return NextResponse.json(
                { error: 'Application not found' },
                { status: 404 }
            )
        }

        // Check permissions (job owner or admin)
        if (
            application.job.recruiterId !== request.user.userId &&
            request.user.role !== UserRole.ADMIN
        ) {
            return NextResponse.json(
                { error: 'Forbidden - You can only update applications for your jobs' },
                { status: 403 }
            )
        }

        // Validate status if provided
        let targetStatus: ApplicationStatus | undefined = undefined
        if (status) {
            const upper = String(status).trim().toUpperCase()
            if (Object.values(ApplicationStatus).includes(upper as any)) {
                targetStatus = upper as ApplicationStatus
            } else {
                return NextResponse.json(
                    { error: `Invalid status: ${status}. Must be one of ${Object.values(ApplicationStatus).join(', ')}` },
                    { status: 400 }
                )
            }
        }

        const statusChanged = targetStatus !== undefined && targetStatus !== application.status

        // Update application
        const updatedApplication = await prisma.application.update({
            where: { id },
            data: {
                ...(targetStatus && { status: targetStatus }),
                ...(notes !== undefined && { notes }),
                // Set selectedAt timestamp when status changes to SELECTED (if not already set)
                ...(targetStatus === 'SELECTED' && !application.selectedAt && { selectedAt: new Date() }),
            },
            include: {
                candidate: {
                    include: {
                        candidateProfile: true,
                    },
                },
                job: {
                    include: {
                        recruiter: {
                            include: {
                                recruiterProfile: true,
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
        })

        // Record status history entry if status changed or notes provided
        const companyName = updatedApplication.job.recruiter.recruiterProfile?.companyName || 'Recruitment Team'
        const actorDisplay = request.user.role === UserRole.ADMIN
            ? 'Hirezium Admin'
            : `${companyName} Recruitment Team`

        let historyEntryId: string | null = null
        if (statusChanged || (notes !== undefined && String(notes).trim() !== '')) {
            try {
                const effectiveStatus = (targetStatus || application.status) as ApplicationStatus
                const effectiveStage = getStageLabel(effectiveStatus)

                const hist = await prisma.applicationStatusHistory.create({
                    data: {
                        applicationId: id,
                        status: effectiveStatus,
                        stageName: effectiveStage,
                        notes: notes ? String(notes).trim() : `Status progressed to ${effectiveStage}`,
                        changedBy: actorDisplay,
                    },
                })
                historyEntryId = hist.id
            } catch (histErr) {
                console.error('Failed to record status history:', histErr)
            }
        }

        // Auto-increment placement stats when status changes to SELECTED
        if (targetStatus === 'SELECTED' && application.status !== 'SELECTED' && !application.selectedAt) {
            try {
                const currentYear = new Date().getFullYear()
                const companyName = updatedApplication.job.recruiter.recruiterProfile?.companyName || 'Unknown Company'

                // Increment yearly placement stats
                await prisma.placementStats.upsert({
                    where: { year: currentYear },
                    update: {
                        totalPlaced: {
                            increment: 1,
                        },
                    },
                    create: {
                        year: currentYear,
                        totalPlaced: 1,
                    },
                })

                // Increment company placement stats
                await prisma.companyPlacementStats.upsert({
                    where: {
                        companyName_year: {
                            companyName,
                            year: currentYear,
                        },
                    },
                    update: {
                        placedCount: {
                            increment: 1,
                        },
                    },
                    create: {
                        companyName,
                        year: currentYear,
                        placedCount: 1,
                    },
                })

                // Increment job's selectedCount
                await prisma.job.update({
                    where: { id: application.jobId },
                    data: {
                        selectedCount: {
                            increment: 1,
                        },
                    },
                })

                console.log(`✅ Placement stats updated: ${companyName} - ${currentYear}`)
            } catch (statsError) {
                console.error('Failed to update placement stats:', statsError)
            }
        }

        // Send email notification via centralized outbox when status changed, or when recruiter explicitly requests sendUpdateEmail
        const shouldSendEmail =
            (statusChanged && targetStatus && targetStatus !== ApplicationStatus.NEW) ||
            (!statusChanged && Boolean(sendUpdateEmail) && notes !== undefined && String(notes).trim() !== '')

        let emailResult: { accepted: boolean; status: string; notificationId: string } | null = null

        if (shouldSendEmail) {
            try {
                const { sendApplicationStatusEmail } = await import('@/lib/email')
                const candidateName = updatedApplication.candidate.candidateProfile
                    ? `${updatedApplication.candidate.candidateProfile.firstName || ''} ${updatedApplication.candidate.candidateProfile.lastName || ''}`.trim() || 'Candidate'
                    : 'Candidate'
                const candidateEmail = updatedApplication.candidate.email
                const jobTitle = updatedApplication.job.title
                const effectiveStatus = (targetStatus || updatedApplication.status) as ApplicationStatus
                const stageNumber = effectiveStatus.startsWith('STAGE_')
                    ? parseInt(effectiveStatus.replace('STAGE_', ''), 10)
                    : updatedApplication.currentStage

                const idempotencyKey = statusChanged
                    ? `app-status:${id}:${effectiveStatus}:${historyEntryId || updatedApplication.updatedAt.toISOString()}`
                    : `app-note:${id}:${historyEntryId || Date.now()}`

                const res = await sendApplicationStatusEmail({
                    to: candidateEmail,
                    candidateName,
                    jobTitle,
                    companyName,
                    status: effectiveStatus,
                    currentStage: stageNumber,
                    totalStages: updatedApplication.job.stages,
                    notes: notes ? String(notes).trim() : null,
                    applicationId: id,
                    idempotencyKey,
                })
                emailResult = {
                    accepted: res.accepted,
                    status: res.status,
                    notificationId: res.notificationId,
                }
            } catch (emailError) {
                console.error('Failed to queue/send status update email:', emailError)
            }
        }

        return NextResponse.json({
            message: 'Application updated successfully',
            application: updatedApplication,
            emailResult,
            success: true,
        })
    } catch (error: any) {
        console.error('Update application error:', error)
        return NextResponse.json(
            { error: 'Failed to update application', details: error.message },
            { status: 500 }
        )
    }
}

// DELETE /api/applications/[id] - Delete application (Recruiter/Admin)
async function deleteApplicationHandler(
    request: AuthenticatedRequest,
    context?: any
) {
    try {
        if (!request.user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const id = await resolveParamId(context)
        if (!id) {
            return NextResponse.json({ error: 'Application ID is required' }, { status: 400 })
        }

        const application = await prisma.application.findUnique({
            where: { id },
            include: { job: true },
        })

        if (!application) {
            return NextResponse.json({ error: 'Application not found' }, { status: 404 })
        }

        if (
            application.job.recruiterId !== request.user.userId &&
            request.user.role !== UserRole.ADMIN
        ) {
            return NextResponse.json(
                { error: 'Forbidden - You can only delete applications for your jobs' },
                { status: 403 }
            )
        }

        await prisma.application.delete({
            where: { id },
        })

        return NextResponse.json({ message: 'Application deleted successfully', success: true })
    } catch (error: any) {
        console.error('Delete application error:', error)
        return NextResponse.json(
            { error: 'Failed to delete application', details: error.message },
            { status: 500 }
        )
    }
}

export const GET = requireAuth(getApplicationHandler)
export const PUT = requireRole([UserRole.RECRUITER, UserRole.ADMIN])(updateApplicationHandler)
export const DELETE = requireRole([UserRole.RECRUITER, UserRole.ADMIN])(deleteApplicationHandler)
