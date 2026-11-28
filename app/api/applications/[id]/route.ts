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
        const { status, notes } = body

        // Check if application exists
        const application = await prisma.application.findUnique({
            where: { id },
            include: { job: true },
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
            },
        })

        // Record status history entry if status changed or notes provided
        if (statusChanged || (notes !== undefined && String(notes).trim() !== '')) {
            try {
                const effectiveStatus = (targetStatus || application.status) as ApplicationStatus
                const effectiveStage = getStageLabel(effectiveStatus)

                await prisma.applicationStatusHistory.create({
                    data: {
                        applicationId: id,
                        status: effectiveStatus,
                        stageName: effectiveStage,
                        notes: notes ? String(notes).trim() : `Status progressed to ${effectiveStage}`,
                        changedBy: request.user.email || (request.user.role === UserRole.ADMIN ? 'Admin' : 'Recruiter'),
                    },
                })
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

        // Send email notification asynchronously if status changed
        if (statusChanged && targetStatus) {
            try {
                const {
                    sendStageProgressionEmail,
                    sendRejectionEmail,
                    sendSelectionEmail,
                } = await import('@/lib/email')

                const candidateName = updatedApplication.candidate.candidateProfile
                    ? `${updatedApplication.candidate.candidateProfile.firstName} ${updatedApplication.candidate.candidateProfile.lastName}`.trim()
                    : 'Candidate'
                const candidateEmail = updatedApplication.candidate.email
                const jobTitle = updatedApplication.job.title

                if (targetStatus === 'REJECTED') {
                    await sendRejectionEmail(
                        candidateEmail,
                        candidateName,
                        jobTitle,
                        updatedApplication.currentStage
                    )
                } else if (targetStatus === 'SELECTED') {
                    await sendSelectionEmail(candidateEmail, candidateName, jobTitle)
                } else if (targetStatus === 'INTERVIEW') {
                    await sendStageProgressionEmail(
                        candidateEmail,
                        candidateName,
                        jobTitle,
                        4,
                        5
                    )
                } else if (targetStatus.startsWith('STAGE_')) {
                    const stageNumber = parseInt(targetStatus.replace('STAGE_', ''))
                    await sendStageProgressionEmail(
                        candidateEmail,
                        candidateName,
                        jobTitle,
                        stageNumber,
                        updatedApplication.job.stages
                    )
                }
            } catch (emailError) {
                console.error('Failed to send status update email:', emailError)
            }
        }

        return NextResponse.json({
            message: 'Application updated successfully',
            application: updatedApplication,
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
