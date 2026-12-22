import { prisma } from './prisma'
import { EmailStatus, BulkCampaignStatus } from '@prisma/client'
import { checkRecipientEligibility } from './recipient-eligibility'
import {
    getEmailTransporter,
    getSmtpConfigStatus,
    sanitizeSmtpError,
    getAppUrl,
} from './email-config'
import {
    buildApplicationReceivedTemplate,
    buildApplicationStatusTemplate,
    buildInterviewTemplate,
    buildPasswordResetTemplate,
    buildRecruiterInvitationTemplate,
    buildRecruiterApprovalTemplate,
    buildClientEnquiryConfirmationTemplate,
    buildClientEnquiryAdminAlertTemplate,
    buildContactEnquiryAckTemplate,
    buildContactEnquiryAdminAlertTemplate,
    buildBulkEmailTemplate,
    renderPersonalizedText,
    findUnsupportedPlaceholders,
    renderBulkMessageHtml,
} from './email-templates'

export type EmailErrorClass =
    | 'CONFIG_ERROR'
    | 'AUTH_ERROR'
    | 'CONNECTION_TIMEOUT'
    | 'RATE_LIMIT'
    | 'INVALID_RECIPIENT'
    | 'TRANSIENT_SMTP'
    | 'UNKNOWN'

export function classifyEmailError(error: any): { errorClass: EmailErrorClass; retryable: boolean } {
    const code = String(error?.code || '').toUpperCase()
    const responseCode = Number(error?.responseCode || 0)
    const msg = String(error?.message || '').toLowerCase()

    if (msg.includes('missing required smtp configuration')) {
        return { errorClass: 'CONFIG_ERROR', retryable: false }
    }
    if (code === 'EAUTH' || responseCode === 535 || responseCode === 534 || msg.includes('invalid login') || msg.includes('authentication failed')) {
        return { errorClass: 'AUTH_ERROR', retryable: false }
    }
    if (code === 'ETIMEDOUT' || code === 'ESOCKET' || code === 'ECONNRESET' || code === 'ECONNREFUSED' || msg.includes('timeout')) {
        return { errorClass: 'CONNECTION_TIMEOUT', retryable: true }
    }
    if (responseCode === 421 || responseCode === 450 || responseCode === 451 || responseCode === 452 || msg.includes('rate limit') || msg.includes('too many') || msg.includes('quota')) {
        return { errorClass: 'RATE_LIMIT', retryable: true }
    }
    if (responseCode === 550 || responseCode === 551 || responseCode === 553 || code === 'EENVELOPE' || msg.includes('invalid address') || msg.includes('no recipients')) {
        return { errorClass: 'INVALID_RECIPIENT', retryable: false }
    }
    if (responseCode >= 400 && responseCode < 500) {
        return { errorClass: 'TRANSIENT_SMTP', retryable: true }
    }
    return { errorClass: 'UNKNOWN', retryable: true }
}

function getBackoffMs(attemptCount: number): number {
    // 1 min, 5 min, 15 min
    const schedule = [60_000, 5 * 60_000, 15 * 60_000]
    return schedule[Math.min(Math.max(attemptCount - 1, 0), schedule.length - 1)]
}

export interface EnqueueEmailParams {
    eventType: string
    recipient: string
    subject: string
    html: string
    text: string
    templateId?: string
    replyTo?: string
    idempotencyKey?: string
    isTransactional?: boolean
    applicationId?: string
    invitationId?: string
    clientEnquiryId?: string
    contactEnquiryId?: string
    bulkCampaignId?: string
    maxAttempts?: number
    sendImmediately?: boolean
}

export interface EmailDispatchResult {
    notificationId: string
    status: EmailStatus
    accepted: boolean
    providerMessageId?: string | null
    error?: string | null
    errorClass?: string | null
}

/**
 * Persists an email notification to the outbox and dispatches it (unless sendImmediately === false).
 * Guarantees idempotency when idempotencyKey is provided and never marks SMTP acceptance as DELIVERED.
 */
export async function queueAndSendEmail(params: EnqueueEmailParams): Promise<EmailDispatchResult> {
    const normalizedRecipient = params.recipient.trim().toLowerCase()
    const isTransactional = params.isTransactional !== false

    // Idempotency check
    if (params.idempotencyKey) {
        const existing = await prisma.emailNotification.findUnique({
            where: { idempotencyKey: params.idempotencyKey },
        })
        if (existing && (existing.status === 'QUEUED' || existing.status === 'SENDING' || existing.status === 'ACCEPTED' || existing.status === 'DELIVERED')) {
            return {
                notificationId: existing.id,
                status: existing.status,
                accepted: existing.status === 'ACCEPTED' || existing.status === 'DELIVERED',
                providerMessageId: existing.providerMessageId,
            }
        }
    }

    // Check live recipient eligibility (User + ExternalCandidate consent/suppression) for non-transactional emails
    if (!isTransactional) {
        const eligibility = await checkRecipientEligibility(normalizedRecipient, { isTransactional: false })
        if (!eligibility.eligible) {
            const skipped = await prisma.emailNotification.create({
                data: {
                    eventType: params.eventType,
                    idempotencyKey: params.idempotencyKey || null,
                    recipient: normalizedRecipient,
                    subject: params.subject,
                    templateId: params.templateId || null,
                    htmlBody: params.html,
                    textBody: params.text,
                    replyTo: params.replyTo || null,
                    isTransactional: false,
                    status: EmailStatus.SKIPPED,
                    lastError: `Ineligible recipient: ${eligibility.reason || 'SUPPRESSED'}`,
                    applicationId: params.applicationId || null,
                    invitationId: params.invitationId || null,
                    clientEnquiryId: params.clientEnquiryId || null,
                    contactEnquiryId: params.contactEnquiryId || null,
                    bulkCampaignId: params.bulkCampaignId || null,
                    externalCandidateId: eligibility.externalCandidateId || null,
                    recipientSource: eligibility.source,
                },
            })
            return {
                notificationId: skipped.id,
                status: EmailStatus.SKIPPED,
                accepted: false,
                error: skipped.lastError,
            }
        }
    }

    const notification = await prisma.emailNotification.create({
        data: {
            eventType: params.eventType,
            idempotencyKey: params.idempotencyKey || null,
            recipient: normalizedRecipient,
            subject: params.subject,
            templateId: params.templateId || null,
            htmlBody: params.html,
            textBody: params.text,
            replyTo: params.replyTo || null,
            isTransactional,
            status: EmailStatus.QUEUED,
            maxAttempts: params.maxAttempts ?? 3,
            applicationId: params.applicationId || null,
            invitationId: params.invitationId || null,
            clientEnquiryId: params.clientEnquiryId || null,
            contactEnquiryId: params.contactEnquiryId || null,
            bulkCampaignId: params.bulkCampaignId || null,
        },
    })

    if (params.sendImmediately === false) {
        return {
            notificationId: notification.id,
            status: EmailStatus.QUEUED,
            accepted: false,
        }
    }

    return attemptSendNotification(notification.id)
}

export async function attemptSendNotification(notificationId: string): Promise<EmailDispatchResult> {
    const notification = await prisma.emailNotification.findUnique({
        where: { id: notificationId },
    })

    if (!notification) {
        return {
            notificationId,
            status: EmailStatus.FAILED,
            accepted: false,
            error: 'Notification record not found',
        }
    }

    if (notification.status === EmailStatus.ACCEPTED || notification.status === EmailStatus.DELIVERED || notification.status === EmailStatus.SKIPPED) {
        return {
            notificationId: notification.id,
            status: notification.status,
            accepted: notification.status === EmailStatus.ACCEPTED || notification.status === EmailStatus.DELIVERED,
            providerMessageId: notification.providerMessageId,
        }
    }

    // Send-time re-check: guarantee unsubscribed / unpermitted recipients NEVER receive queued marketing emails
    let listUnsubscribeUrl: string | null = null
    if (!notification.isTransactional) {
        const eligibility = await checkRecipientEligibility(notification.recipient, { isTransactional: false })
        if (!eligibility.eligible) {
            const reason = `Skipped at send time: ${eligibility.reason || 'INELIGIBLE'}`
            await prisma.emailNotification.update({
                where: { id: notification.id },
                data: {
                    status: EmailStatus.SKIPPED,
                    lastError: reason,
                    lockedAt: null,
                    lockedBy: null,
                    nextRetryAt: null,
                },
            })
            return {
                notificationId: notification.id,
                status: EmailStatus.SKIPPED,
                accepted: false,
                error: reason,
            }
        }
        if (eligibility.unsubscribeToken) {
            listUnsubscribeUrl = `${getAppUrl()}/api/email/unsubscribe?token=${eligibility.unsubscribeToken}`
        }
    }

    const config = getSmtpConfigStatus()
    const nextAttemptCount = notification.attemptCount + 1

    await prisma.emailNotification.update({
        where: { id: notification.id },
        data: {
            status: EmailStatus.SENDING,
            attemptCount: nextAttemptCount,
            lastAttemptAt: new Date(),
        },
    })

    if (!config.isConfigured) {
        const errMsg = `Missing required SMTP configuration: ${config.missingVars.join(', ')}`
        await prisma.emailNotification.update({
            where: { id: notification.id },
            data: {
                status: EmailStatus.FAILED,
                errorClass: 'CONFIG_ERROR',
                lastError: errMsg,
                lockedAt: null,
                lockedBy: null,
                nextRetryAt: null,
            },
        })
        return {
            notificationId: notification.id,
            status: EmailStatus.FAILED,
            accepted: false,
            error: errMsg,
            errorClass: 'CONFIG_ERROR',
        }
    }

    try {
        const transporter = getEmailTransporter()
        const headers: Record<string, string> = {}
        if (listUnsubscribeUrl) {
            headers['List-Unsubscribe'] = `<${listUnsubscribeUrl}>`
            headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click'
        }

        const info = await transporter.sendMail({
            from: config.from,
            to: notification.recipient,
            replyTo: notification.replyTo || config.replyTo,
            subject: notification.subject,
            html: notification.htmlBody,
            text: notification.textBody,
            ...(Object.keys(headers).length > 0 ? { headers } : {}),
        })

        await prisma.emailNotification.update({
            where: { id: notification.id },
            data: {
                status: EmailStatus.ACCEPTED,
                providerMessageId: info.messageId || null,
                acceptedAt: new Date(),
                errorClass: null,
                lastError: null,
                lockedAt: null,
                lockedBy: null,
                nextRetryAt: null,
            },
        })

        return {
            notificationId: notification.id,
            status: EmailStatus.ACCEPTED,
            accepted: true,
            providerMessageId: info.messageId || null,
        }
    } catch (error: any) {
        const { errorClass, retryable } = classifyEmailError(error)
        const sanitized = sanitizeSmtpError(error)
        const canRetry = retryable && nextAttemptCount < notification.maxAttempts
        const nextRetryAt = canRetry ? new Date(Date.now() + getBackoffMs(nextAttemptCount)) : null

        await prisma.emailNotification.update({
            where: { id: notification.id },
            data: {
                status: EmailStatus.FAILED,
                errorClass,
                lastError: sanitized,
                nextRetryAt,
            },
        })

        return {
            notificationId: notification.id,
            status: EmailStatus.FAILED,
            accepted: false,
            error: sanitized,
            errorClass,
        }
    }
}

export async function retryDueNotifications(limit = 20): Promise<{
    processed: number
    accepted: number
    failed: number
}> {
    const now = new Date()
    const due = await prisma.emailNotification.findMany({
        where: {
            OR: [
                { status: EmailStatus.QUEUED },
                {
                    status: EmailStatus.FAILED,
                    nextRetryAt: { lte: now },
                },
            ],
        },
        orderBy: { createdAt: 'asc' },
        take: limit,
    })

    let accepted = 0
    let failed = 0
    for (const item of due) {
        const res = await attemptSendNotification(item.id)
        if (res.accepted) accepted++
        else failed++
    }

    return { processed: due.length, accepted, failed }
}

/**
 * Processes a BulkEmailCampaign with batching, concurrency control, and provider-aware rate limiting.
 */
export async function processBulkCampaignBatch(
    campaignId: string,
    options: { batchSize?: number; concurrency?: number; delayMs?: number } = {}
): Promise<{
    campaignId: string
    sent: number
    failed: number
    skipped: number
    status: BulkCampaignStatus
}> {
    const batchSize = options.batchSize ?? 10
    const concurrency = options.concurrency ?? 2
    const delayMs = options.delayMs ?? 300

    await prisma.bulkEmailCampaign.update({
        where: { id: campaignId },
        data: { status: BulkCampaignStatus.PROCESSING },
    })

    const queuedItems = await prisma.emailNotification.findMany({
        where: {
            bulkCampaignId: campaignId,
            status: { in: [EmailStatus.QUEUED, EmailStatus.FAILED] },
        },
        orderBy: { createdAt: 'asc' },
    })

    let sent = 0
    let failed = 0
    let skipped = 0

    for (let i = 0; i < queuedItems.length; i += batchSize) {
        const batch = queuedItems.slice(i, i + batchSize)
        for (let j = 0; j < batch.length; j += concurrency) {
            const chunk = batch.slice(j, j + concurrency)
            const results = await Promise.all(
                chunk.map((n) => attemptSendNotification(n.id))
            )
            for (const r of results) {
                if (r.accepted) sent++
                else if (r.status === EmailStatus.SKIPPED) skipped++
                else failed++
            }
        }
        if (i + batchSize < queuedItems.length && delayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, delayMs))
        }
    }

    // Recompute totals from DB for accuracy
    const counts = await prisma.emailNotification.groupBy({
        by: ['status'],
        where: { bulkCampaignId: campaignId },
        _count: { _all: true },
    })

    let totalSent = 0
    let totalFailed = 0
    let totalSkipped = 0
    for (const row of counts) {
        if (row.status === EmailStatus.ACCEPTED || row.status === EmailStatus.DELIVERED) {
            totalSent += row._count._all
        } else if (row.status === EmailStatus.FAILED) {
            totalFailed += row._count._all
        } else if (row.status === EmailStatus.SKIPPED) {
            totalSkipped += row._count._all
        }
    }

    let finalStatus: BulkCampaignStatus = BulkCampaignStatus.COMPLETED
    if (totalFailed > 0 && totalSent > 0) {
        finalStatus = BulkCampaignStatus.PARTIAL_FAILURE
    } else if (totalFailed > 0 && totalSent === 0) {
        finalStatus = BulkCampaignStatus.FAILED
    }

    await prisma.bulkEmailCampaign.update({
        where: { id: campaignId },
        data: {
            sentCount: totalSent,
            failedCount: totalFailed,
            skippedCount: totalSkipped,
            status: finalStatus,
            completedAt: new Date(),
        },
    })

    return {
        campaignId,
        sent,
        failed,
        skipped,
        status: finalStatus,
    }
}

// ---------------------------------------------------------------------------
// High-level domain email helpers (all backed by outbox + branded templates)
// ---------------------------------------------------------------------------

export async function sendApplicationReceivedEmail(
    to: string,
    name: string,
    jobTitle: string,
    companyName: string,
    applicationId?: string
) {
    const tpl = buildApplicationReceivedTemplate({
        candidateName: name,
        jobTitle,
        companyName,
    })
    return queueAndSendEmail({
        eventType: 'APPLICATION_RECEIVED',
        recipient: to,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        templateId: tpl.templateId,
        applicationId,
        idempotencyKey: applicationId ? `app-received:${applicationId}` : undefined,
    })
}

export async function sendApplicationStatusEmail(params: {
    to: string
    candidateName: string
    jobTitle: string
    companyName: string
    status: string
    currentStage?: number
    totalStages?: number
    notes?: string | null
    applicationId?: string
    idempotencyKey?: string
    sendImmediately?: boolean
}) {
    const tpl = buildApplicationStatusTemplate({
        candidateName: params.candidateName,
        jobTitle: params.jobTitle,
        companyName: params.companyName,
        status: params.status,
        currentStage: params.currentStage,
        totalStages: params.totalStages,
        notes: params.notes,
    })
    return queueAndSendEmail({
        eventType: 'APPLICATION_STATUS_UPDATE',
        recipient: params.to,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        templateId: tpl.templateId,
        applicationId: params.applicationId,
        idempotencyKey: params.idempotencyKey,
        sendImmediately: params.sendImmediately,
    })
}

export async function sendStageProgressionEmail(
    to: string,
    name: string,
    jobTitle: string,
    currentStage: number,
    totalStages: number,
    companyName = 'Hirezium Partner',
    applicationId?: string
) {
    return sendApplicationStatusEmail({
        to,
        candidateName: name,
        jobTitle,
        companyName,
        status: `STAGE_${currentStage}`,
        currentStage,
        totalStages,
        applicationId,
        idempotencyKey: applicationId ? `app-stage:${applicationId}:${currentStage}` : undefined,
    })
}

export async function sendRejectionEmail(
    to: string,
    name: string,
    jobTitle: string,
    stage: number,
    companyName = 'Hirezium Partner',
    applicationId?: string
) {
    return sendApplicationStatusEmail({
        to,
        candidateName: name,
        jobTitle,
        companyName,
        status: 'REJECTED',
        currentStage: stage,
        applicationId,
        idempotencyKey: applicationId ? `app-rejected:${applicationId}` : undefined,
    })
}

export async function sendSelectionEmail(
    to: string,
    name: string,
    jobTitle: string,
    companyName = 'Hirezium Partner',
    applicationId?: string
) {
    return sendApplicationStatusEmail({
        to,
        candidateName: name,
        jobTitle,
        companyName,
        status: 'SELECTED',
        applicationId,
        idempotencyKey: applicationId ? `app-selected:${applicationId}` : undefined,
    })
}

export async function sendInterviewNotificationEmail(params: {
    to: string
    action: 'SCHEDULED' | 'RESCHEDULED' | 'CANCELLED'
    candidateName: string
    jobTitle: string
    companyName: string
    roundName: string
    interviewDate: string
    startTime: string
    endTime: string
    timeZone: string
    mode: string
    meetingLinkOrLocation?: string | null
    instructions?: string | null
    cancellationReason?: string | null
    applicationId: string
    interviewId: string
}) {
    const tpl = buildInterviewTemplate(params)
    return queueAndSendEmail({
        eventType: `INTERVIEW_${params.action}`,
        recipient: params.to,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        templateId: tpl.templateId,
        applicationId: params.applicationId,
        idempotencyKey: `interview:${params.interviewId}:${params.action}:${Date.now()}`,
    })
}

export async function sendPasswordResetEmail(to: string, resetLink: string, userId?: string) {
    const tpl = buildPasswordResetTemplate(resetLink)
    return queueAndSendEmail({
        eventType: 'PASSWORD_RESET',
        recipient: to,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        templateId: tpl.templateId,
        isTransactional: true,
        idempotencyKey: userId ? `pwd-reset:${userId}:${Math.floor(Date.now() / 60000)}` : undefined,
    })
}

export async function sendRecruiterInvitationEmail(
    to: string,
    invitationLink: string,
    companyName?: string,
    invitationId?: string
) {
    const tpl = buildRecruiterInvitationTemplate({ invitationLink, companyName })
    return queueAndSendEmail({
        eventType: 'RECRUITER_INVITE',
        recipient: to,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        templateId: tpl.templateId,
        invitationId,
    })
}

export async function sendRecruiterApprovalEmail(
    to: string,
    status: 'APPROVED' | 'REJECTED',
    companyName?: string | null
) {
    const tpl = buildRecruiterApprovalTemplate({ companyName, status })
    return queueAndSendEmail({
        eventType: `RECRUITER_${status}`,
        recipient: to,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        templateId: tpl.templateId,
    })
}

export async function sendClientEnquiryConfirmationEmail(
    to: string,
    contactPerson: string,
    referenceId: string,
    companyName: string,
    roleCount: number,
    clientEnquiryId?: string
) {
    const config = getSmtpConfigStatus()
    const tpl = buildClientEnquiryConfirmationTemplate({
        contactPerson,
        referenceId,
        companyName,
        roleCount,
        supportEmail: config.replyTo,
    })
    return queueAndSendEmail({
        eventType: 'CLIENT_ENQUIRY_CONFIRMATION',
        recipient: to,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        templateId: tpl.templateId,
        replyTo: config.replyTo,
        clientEnquiryId,
        idempotencyKey: clientEnquiryId ? `client-enquiry-ack:${clientEnquiryId}` : undefined,
    })
}

export async function sendAdminNewEnquiryAlertEmail(
    referenceId: string,
    companyName: string,
    contactPerson: string,
    email: string,
    phone: string,
    roles: string[],
    channels: string[],
    clientEnquiryId?: string
) {
    const config = getSmtpConfigStatus()
    const tpl = buildClientEnquiryAdminAlertTemplate({
        referenceId,
        companyName,
        contactPerson,
        email,
        phone,
        roles,
        channels,
    })
    return queueAndSendEmail({
        eventType: 'CLIENT_ENQUIRY_ADMIN_ALERT',
        recipient: config.adminNotificationEmail,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
        templateId: tpl.templateId,
        replyTo: email,
        clientEnquiryId,
        idempotencyKey: clientEnquiryId ? `client-enquiry-admin:${clientEnquiryId}` : undefined,
    })
}

export async function sendContactEnquiryEmails(params: {
    contactEnquiryId: string
    referenceId: string
    name: string
    email: string
    phone?: string | null
    companyName?: string | null
    category: string
    message: string
}) {
    const config = getSmtpConfigStatus()
    const ackTpl = buildContactEnquiryAckTemplate({
        name: params.name,
        referenceId: params.referenceId,
        category: params.category,
        supportEmail: config.replyTo,
    })
    const adminTpl = buildContactEnquiryAdminAlertTemplate({
        referenceId: params.referenceId,
        name: params.name,
        email: params.email,
        phone: params.phone,
        companyName: params.companyName,
        category: params.category,
        message: params.message,
    })

    const [ackResult, adminResult] = await Promise.all([
        queueAndSendEmail({
            eventType: 'CONTACT_ENQUIRY_ACK',
            recipient: params.email,
            subject: ackTpl.subject,
            html: ackTpl.html,
            text: ackTpl.text,
            templateId: ackTpl.templateId,
            replyTo: config.replyTo,
            contactEnquiryId: params.contactEnquiryId,
            idempotencyKey: `contact-ack:${params.contactEnquiryId}`,
        }),
        queueAndSendEmail({
            eventType: 'CONTACT_ENQUIRY_ADMIN_ALERT',
            recipient: config.adminNotificationEmail,
            subject: adminTpl.subject,
            html: adminTpl.html,
            text: adminTpl.text,
            templateId: adminTpl.templateId,
            replyTo: params.email,
            contactEnquiryId: params.contactEnquiryId,
            idempotencyKey: `contact-admin:${params.contactEnquiryId}`,
        }),
    ])

    return { ackResult, adminResult }
}

export {
    buildBulkEmailTemplate,
    renderPersonalizedText,
    findUnsupportedPlaceholders,
    renderBulkMessageHtml,
    getAppUrl,
    getSmtpConfigStatus,
}
