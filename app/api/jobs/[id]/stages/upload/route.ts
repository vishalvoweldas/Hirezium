import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireRole, AuthenticatedRequest } from '@/lib/middleware'
import { UserRole, ApplicationStatus } from '@prisma/client'
import { parseUploadedFile } from '@/lib/fileParser'
import { sendApplicationStatusEmail, attemptSendNotification } from '@/lib/email'
import { validateUploadedFile } from '@/lib/file-validation'
import { scanFileBuffer, isMalwareScanningEnabled } from '@/lib/malware-scanner'
import crypto from 'crypto'

const MAX_STAGE_UPLOAD_BYTES = 10 * 1024 * 1024 // 10MB

// POST /api/jobs/[id]/stages/upload - Preview or apply Excel/PDF stage progression
async function uploadStageFileHandler(
    request: AuthenticatedRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: jobId } = await params

        const job = await prisma.job.findUnique({
            where: { id: jobId },
            include: {
                recruiter: { include: { recruiterProfile: true } },
            },
        })

        if (!job) {
            return NextResponse.json({ error: 'Job not found' }, { status: 404 })
        }

        if (
            job.recruiterId !== request.user!.userId &&
            request.user!.role !== UserRole.ADMIN
        ) {
            return NextResponse.json(
                { error: 'Forbidden - You can only manage stages for your jobs' },
                { status: 403 }
            )
        }

        const formData = await request.formData()
        const file = formData.get('file') as File
        const currentStageStr = formData.get('currentStage') as string
        const isPreview = formData.get('preview') === 'true'
        const confirmMassReject = formData.get('confirmMassReject') === 'true'

        if (!file) {
            return NextResponse.json({ error: 'No file uploaded' }, { status: 400 })
        }

        if (!currentStageStr) {
            return NextResponse.json({ error: 'Current stage is required' }, { status: 400 })
        }

        const currentStage = parseInt(currentStageStr, 10)
        if (isNaN(currentStage) || currentStage < 1 || currentStage > job.stages) {
            return NextResponse.json(
                { error: `Current stage must be between 1 and ${job.stages}` },
                { status: 400 }
            )
        }

        const arrayBuffer = await file.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)
        const validation = validateUploadedFile(buffer, file.name, file.type, {
            allowedExtensions: ['xlsx', 'xls', 'csv', 'pdf'],
            maxBytes: MAX_STAGE_UPLOAD_BYTES,
        })
        if (!validation.ok) {
            return NextResponse.json(
                { error: validation.error || 'Invalid uploaded file.' },
                { status: 400 }
            )
        }

        // Fail-closed malware scan when MALWARE_SCANNING_ENABLED="true"; deferred otherwise
        if (isMalwareScanningEnabled()) {
            const scanResult = await scanFileBuffer(buffer)
            if (scanResult.verdict === 'QUARANTINED') {
                return NextResponse.json(
                    { error: 'Uploaded file was quarantined by malware scanning.', scanStatus: 'QUARANTINED' },
                    { status: 422 }
                )
            }
            if (scanResult.verdict !== 'CLEAN') {
                return NextResponse.json(
                    { error: 'Malware scanning service is unavailable. File processing is blocked.', scanStatus: scanResult.verdict },
                    { status: 503 }
                )
            }
        } else {
            console.warn(
                JSON.stringify({
                    type: 'MALWARE_SCAN_DEFERRED',
                    timestamp: new Date().toISOString(),
                    route: `/api/jobs/${jobId}/stages/upload`,
                    filename: validation.sanitizedName,
                })
            )
        }
        const fileHash = crypto.createHash('sha256').update(buffer).digest('hex')

        // Prevent duplicate progression when the exact same spreadsheet is re-uploaded
        if (!isPreview) {
            const existingBatch = await prisma.stageUploadBatch.findUnique({
                where: {
                    jobId_stage_fileHash: {
                        jobId,
                        stage: currentStage,
                        fileHash,
                    },
                },
            })
            if (existingBatch) {
                return NextResponse.json(
                    {
                        error: 'This exact spreadsheet has already been processed for this stage. Upload an updated file to proceed.',
                        duplicateBatch: existingBatch,
                    },
                    { status: 409 }
                )
            }
        }

        let passedCandidateEmails: string[]
        let exportTimestamp: Date | undefined

        try {
            const parsed = await parseUploadedFile(buffer, file.name)
            passedCandidateEmails = Array.from(
                new Set(parsed.emails.map((e) => e.trim().toLowerCase()))
            )
            exportTimestamp = parsed.exportTimestamp
        } catch (error: any) {
            return NextResponse.json(
                { error: error.message || 'Failed to parse file' },
                { status: 400 }
            )
        }

        if (passedCandidateEmails.length === 0) {
            return NextResponse.json(
                { error: 'No valid email addresses found in the file' },
                { status: 400 }
            )
        }

        const passedSet = new Set(passedCandidateEmails)

        // Only evaluate candidates at currentStage (and exported before exportTimestamp if present)
        const applications = await prisma.application.findMany({
            where: {
                jobId,
                currentStage,
                status: {
                    notIn: ['REJECTED', 'SELECTED'],
                },
                ...(exportTimestamp && {
                    appliedAt: { lte: exportTimestamp },
                }),
            },
            include: {
                candidate: {
                    include: { candidateProfile: true },
                },
            },
        })

        if (applications.length === 0) {
            return NextResponse.json(
                { error: `No active applications found at Stage ${currentStage}` },
                { status: 400 }
            )
        }

        const toProgress: typeof applications = []
        const toReject: typeof applications = []

        for (const app of applications) {
            const email = app.candidate.email.trim().toLowerCase()
            if (passedSet.has(email)) {
                toProgress.push(app)
            } else {
                toReject.push(app)
            }
        }

        const nextStage = currentStage + 1
        const isLastStage = nextStage > job.stages

        // Preview mode: return affected candidates without mutating DB
        if (isPreview) {
            const matchedSet = new Set(
                toProgress.map((a) => a.candidate.email.trim().toLowerCase())
            )
            const unmatchedEmails = passedCandidateEmails.filter((e) => !matchedSet.has(e))

            return NextResponse.json({
                preview: true,
                currentStage,
                totalEligible: applications.length,
                willProgress: isLastStage ? 0 : toProgress.length,
                willSelect: isLastStage ? toProgress.length : 0,
                willReject: toReject.length,
                unmatchedEmails,
                massRejectionWarning: toProgress.length === 0 && toReject.length > 0,
                candidates: {
                    passing: toProgress.map((a) => ({
                        applicationId: a.id,
                        email: a.candidate.email,
                        name: a.candidate.candidateProfile
                            ? `${a.candidate.candidateProfile.firstName || ''} ${a.candidate.candidateProfile.lastName || ''}`.trim()
                            : 'Candidate',
                        nextStatus: isLastStage ? 'SELECTED' : `STAGE_${nextStage}`,
                    })),
                    rejecting: toReject.map((a) => ({
                        applicationId: a.id,
                        email: a.candidate.email,
                        name: a.candidate.candidateProfile
                            ? `${a.candidate.candidateProfile.firstName || ''} ${a.candidate.candidateProfile.lastName || ''}`.trim()
                            : 'Candidate',
                        nextStatus: 'REJECTED',
                    })),
                },
            })
        }

        // Guard against accidental mass rejection when zero uploaded emails match
        if (toProgress.length === 0 && toReject.length > 0 && !confirmMassReject) {
            return NextResponse.json(
                {
                    error: 'None of the emails in the uploaded file matched active candidates at this stage. Confirm mass rejection if intentional.',
                    requiresMassRejectConfirmation: true,
                    willReject: toReject.length,
                },
                { status: 400 }
            )
        }

        const companyName = job.recruiter.recruiterProfile?.companyName || 'Recruitment Team'
        const actorDisplay = request.user!.role === UserRole.ADMIN
            ? 'Hirezium Admin'
            : `${companyName} Recruitment Team`

        let progressedCount = 0
        let selectedCount = 0
        let rejectedCount = 0
        const dbErrors: string[] = []

        const notificationPayloads: Array<{
            to: string
            candidateName: string
            status: ApplicationStatus
            currentStage: number
            applicationId: string
            idempotencyKey: string
        }> = []

        const historyEntries: Array<{
            applicationId: string
            status: ApplicationStatus
            stageName: string
            notes: string
            changedBy: string
        }> = []

        const selectedIds: string[] = []
        const progressedIds: string[] = []
        const rejectedIds: string[] = []

        for (const application of toProgress) {
            const candidateEmail = application.candidate.email.trim().toLowerCase()
            const candidateName = application.candidate.candidateProfile
                ? `${application.candidate.candidateProfile.firstName || ''} ${application.candidate.candidateProfile.lastName || ''}`.trim() || 'Candidate'
                : 'Candidate'

            if (isLastStage) {
                selectedIds.push(application.id)
                historyEntries.push({
                    applicationId: application.id,
                    status: ApplicationStatus.SELECTED,
                    stageName: 'Selected',
                    notes: `Selected after Stage ${currentStage} spreadsheet evaluation`,
                    changedBy: actorDisplay,
                })
                selectedCount++
                notificationPayloads.push({
                    to: candidateEmail,
                    candidateName,
                    status: ApplicationStatus.SELECTED,
                    currentStage: job.stages,
                    applicationId: application.id,
                    idempotencyKey: `stage-upload:${fileHash}:${application.id}:SELECTED`,
                })
            } else {
                const stageStatus = `STAGE_${nextStage}` as ApplicationStatus
                progressedIds.push(application.id)
                historyEntries.push({
                    applicationId: application.id,
                    status: stageStatus,
                    stageName: `Stage ${nextStage}`,
                    notes: `Progressed to Stage ${nextStage} via spreadsheet evaluation`,
                    changedBy: actorDisplay,
                })
                progressedCount++
                notificationPayloads.push({
                    to: candidateEmail,
                    candidateName,
                    status: stageStatus,
                    currentStage: nextStage,
                    applicationId: application.id,
                    idempotencyKey: `stage-upload:${fileHash}:${application.id}:STAGE_${nextStage}`,
                })
            }
        }

        for (const application of toReject) {
            const candidateEmail = application.candidate.email.trim().toLowerCase()
            const candidateName = application.candidate.candidateProfile
                ? `${application.candidate.candidateProfile.firstName || ''} ${application.candidate.candidateProfile.lastName || ''}`.trim() || 'Candidate'
                : 'Candidate'

            rejectedIds.push(application.id)
            historyEntries.push({
                applicationId: application.id,
                status: ApplicationStatus.REJECTED,
                stageName: 'Rejected',
                notes: `Not shortlisted after Stage ${currentStage} evaluation`,
                changedBy: actorDisplay,
            })
            rejectedCount++
            notificationPayloads.push({
                to: candidateEmail,
                candidateName,
                status: ApplicationStatus.REJECTED,
                currentStage,
                applicationId: application.id,
                idempotencyKey: `stage-upload:${fileHash}:${application.id}:REJECTED`,
            })
        }

        // Batched atomic DB updates inside a short interactive transaction with explicit timeout safeguard
        await prisma.$transaction(
            async (tx) => {
                if (selectedIds.length > 0) {
                    await tx.application.updateMany({
                        where: { id: { in: selectedIds } },
                        data: {
                            status: ApplicationStatus.SELECTED,
                            currentStage: job.stages,
                            selectedAt: new Date(),
                        },
                    })
                    await tx.job.update({
                        where: { id: jobId },
                        data: { selectedCount: { increment: selectedIds.length } },
                    })
                }

                if (progressedIds.length > 0) {
                    const stageStatus = `STAGE_${nextStage}` as ApplicationStatus
                    await tx.application.updateMany({
                        where: { id: { in: progressedIds } },
                        data: {
                            status: stageStatus,
                            currentStage: nextStage,
                        },
                    })
                }

                if (rejectedIds.length > 0) {
                    await tx.application.updateMany({
                        where: { id: { in: rejectedIds } },
                        data: { status: ApplicationStatus.REJECTED },
                    })
                }

                if (historyEntries.length > 0) {
                    await tx.applicationStatusHistory.createMany({
                        data: historyEntries,
                    })
                }

                await tx.stageUploadBatch.create({
                    data: {
                        jobId,
                        stage: currentStage,
                        fileHash,
                        uploadedById: request.user!.userId,
                        progressedCount,
                        selectedCount,
                        rejectedCount,
                    },
                })
            },
            {
                maxWait: 10000,
                timeout: 20000,
            }
        )

        // Queue all notifications in outbox first, then dispatch in controlled chunks
        const queuedIds: string[] = []
        for (const payload of notificationPayloads) {
            const queued = await sendApplicationStatusEmail({
                to: payload.to,
                candidateName: payload.candidateName,
                jobTitle: job.title,
                companyName,
                status: payload.status,
                currentStage: payload.currentStage,
                totalStages: job.stages,
                applicationId: payload.applicationId,
                idempotencyKey: payload.idempotencyKey,
                sendImmediately: false,
            })
            queuedIds.push(queued.notificationId)
        }

        let notificationsAccepted = 0
        let notificationsFailed = 0
        const failedNotifications: Array<{ notificationId: string; error?: string | null }> = []

        const CONCURRENCY = 3
        for (let i = 0; i < queuedIds.length; i += CONCURRENCY) {
            const chunk = queuedIds.slice(i, i + CONCURRENCY)
            const results = await Promise.all(chunk.map((nid) => attemptSendNotification(nid)))
            for (const r of results) {
                if (r.accepted) {
                    notificationsAccepted++
                } else {
                    notificationsFailed++
                    failedNotifications.push({ notificationId: r.notificationId, error: r.error })
                }
            }
        }

        return NextResponse.json({
            message: 'Stage update completed',
            summary: {
                totalProcessed: applications.length,
                progressed: progressedCount,
                selected: selectedCount,
                rejected: rejectedCount,
                notificationsQueued: queuedIds.length,
                notificationsAccepted,
                notificationsFailed,
                failedNotifications: failedNotifications.length > 0 ? failedNotifications : undefined,
                errors: dbErrors.length > 0 ? dbErrors : undefined,
            },
        })
    } catch (error) {
        console.error('Upload stage file error:', error)
        return NextResponse.json(
            { error: 'Failed to process stage update' },
            { status: 500 }
        )
    }
}

export const POST = requireRole([UserRole.RECRUITER, UserRole.ADMIN])(uploadStageFileHandler)
