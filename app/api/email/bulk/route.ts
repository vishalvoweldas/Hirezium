import { NextResponse } from 'next/server'
import { requireAuth, AuthenticatedRequest } from '@/lib/middleware'
import { prisma } from '@/lib/prisma'
import { UserRole, EmailStatus, BulkCampaignStatus } from '@prisma/client'
import {
    getSmtpConfigStatus,
    getAppUrl,
    buildBulkEmailTemplate,
    queueAndSendEmail,
    processBulkCampaignBatch,
    renderPersonalizedText,
    findUnsupportedPlaceholders,
} from '@/lib/email'
import { sanitizeSpreadsheetText, isValidEmailAddress } from '@/lib/excel-parser'
import { checkRecipientEligibility } from '@/lib/recipient-eligibility'
import { signTrackingToken, createRecipientKey } from '@/lib/tracking-token'

interface RawCandidateInput {
    name?: string
    firstName?: string
    middleName?: string
    lastName?: string
    email?: string
    extra?: Record<string, string>
    [key: string]: any
}

interface NormalizedCandidate {
    name: string
    firstName: string
    middleName: string
    lastName: string
    email: string
    extra: Record<string, string>
}

function normalizeCandidate(raw: RawCandidateInput): NormalizedCandidate {
    const email = sanitizeSpreadsheetText(raw?.email, true).toLowerCase()
    const rawName = sanitizeSpreadsheetText(raw?.name)
    const rawFirst = sanitizeSpreadsheetText(raw?.firstName)
    const rawMiddle = sanitizeSpreadsheetText(raw?.middleName)
    const rawLast = sanitizeSpreadsheetText(raw?.lastName)

    const name = rawName || [rawFirst, rawMiddle, rawLast].filter(Boolean).join(' ').trim()
    let firstName = rawFirst
    let lastName = rawLast
    if (!firstName && name) {
        const parts = name.split(/\s+/)
        firstName = parts[0] || ''
        if (!lastName && parts.length > 1) {
            lastName = parts.slice(1).join(' ')
        }
    }

    const extra: Record<string, string> = {}
    if (raw?.extra && typeof raw.extra === 'object') {
        for (const [k, v] of Object.entries(raw.extra)) {
            extra[k] = sanitizeSpreadsheetText(v)
        }
    }
    for (const [k, v] of Object.entries(raw || {})) {
        if (!['name', 'firstName', 'middleName', 'lastName', 'email', 'extra', 'status', 'issues', 'rowNumber', 'normalizedEmail'].includes(k)) {
            if (typeof v === 'string' || typeof v === 'number') {
                extra[k] = sanitizeSpreadsheetText(v)
            }
        }
    }

    return {
        name,
        firstName,
        middleName: rawMiddle,
        lastName,
        email,
        extra,
    }
}

async function handler(request: AuthenticatedRequest) {
    try {
        const userRole = request.user?.role
        if (userRole !== UserRole.RECRUITER && userRole !== UserRole.ADMIN) {
            return NextResponse.json({ error: 'Unauthorized Access' }, { status: 403 })
        }

        const config = getSmtpConfigStatus()
        const body = await request.json()
        const {
            candidates,
            subject,
            body: emailBody,
            preview = false,
            allowGenericGreeting = false,
            testRecipient,
            sampleRecipient,
            jobId,
        } = body

        if (!subject || !String(subject).trim() || !emailBody || !String(emailBody).trim()) {
            return NextResponse.json({ error: 'Subject and body are required' }, { status: 400 })
        }

        const subjectStr = String(subject).trim()
        const bodyStr = String(emailBody).trim()

        // ------------------------------------------------------------------
        // Mode 1: Controlled single test email (never triggers full campaign)
        // ------------------------------------------------------------------
        if (testRecipient) {
            const targetEmail = String(testRecipient).trim().toLowerCase()
            if (!isValidEmailAddress(targetEmail)) {
                return NextResponse.json({ error: 'Please provide a valid test email address.' }, { status: 400 })
            }
            if (!config.isConfigured) {
                return NextResponse.json(
                    { error: 'Email service is not configured on the server.' },
                    { status: 503 }
                )
            }

            const sample = normalizeCandidate(
                sampleRecipient || {
                    name: 'Sample Candidate',
                    firstName: 'Sample',
                    lastName: 'Candidate',
                    email: targetEmail,
                }
            )

            const renderedSubject = `[TEST] ${renderPersonalizedText(subjectStr, sample, { allowGenericGreeting })}`
            const renderedBody = renderPersonalizedText(bodyStr, sample, { allowGenericGreeting })
            const tpl = buildBulkEmailTemplate({
                subject: renderedSubject,
                bodyText: renderedBody,
            })

            const dispatch = await queueAndSendEmail({
                eventType: 'BULK_TEST_EMAIL',
                recipient: targetEmail,
                subject: tpl.subject,
                html: tpl.html,
                text: tpl.text,
                templateId: 'bulk_test_email',
                isTransactional: true,
            })

            return NextResponse.json({
                testMode: true,
                success: dispatch.accepted,
                status: dispatch.status,
                notificationId: dispatch.notificationId,
                providerMessageId: dispatch.providerMessageId || null,
                error: dispatch.error || null,
                renderedPreview: {
                    to: targetEmail,
                    subject: renderedSubject,
                    body: renderedBody,
                },
            }, { status: dispatch.accepted ? 200 : 502 })
        }

        // ------------------------------------------------------------------
        // Mode 2: Preview or Full Bulk Campaign
        // ------------------------------------------------------------------
        if (!candidates || !Array.isArray(candidates) || candidates.length === 0) {
            return NextResponse.json({ error: 'No candidates provided' }, { status: 400 })
        }

        if (!preview && !config.isConfigured) {
            return NextResponse.json(
                { error: 'Email service is not configured on the server. Contact an administrator.' },
                { status: 503 }
            )
        }

        const seen = new Set<string>()
        const validRecipients: NormalizedCandidate[] = []
        const invalidEmails: string[] = []
        const extraKeysSet = new Set<string>()
        let duplicateCount = 0
        let missingNameCount = 0

        for (const raw of candidates as RawCandidateInput[]) {
            const c = normalizeCandidate(raw)
            Object.keys(c.extra).forEach((k) => extraKeysSet.add(k))

            if (!c.email || !isValidEmailAddress(c.email)) {
                if (c.email) invalidEmails.push(c.email)
                continue
            }
            if (seen.has(c.email)) {
                duplicateCount++
                continue
            }
            seen.add(c.email)

            if (!c.name) {
                missingNameCount++
                if (!allowGenericGreeting && !preview) {
                    continue
                }
            }

            validRecipients.push(c)
        }

        const unsupportedPlaceholders = findUnsupportedPlaceholders(
            `${subjectStr}\n${bodyStr}`,
            Array.from(extraKeysSet)
        )

        // Block personalized send when missing names exist and generic greeting wasn't approved
        if (!preview && missingNameCount > 0 && !allowGenericGreeting) {
            return NextResponse.json(
                {
                    error: `${missingNameCount} recipient(s) are missing a candidate name. Fix them in the table or explicitly approve a generic greeting.`,
                    missingNameCount,
                },
                { status: 400 }
            )
        }

        // For recruiters, scope recipients to candidates who applied to the recruiter's own jobs
        let authorizedRecipients = validRecipients
        let unauthorizedCount = 0

        if (userRole === UserRole.RECRUITER) {
            const recruiterApps = await prisma.application.findMany({
                where: {
                    job: {
                        recruiterId: request.user!.userId,
                        ...(jobId ? { id: String(jobId) } : {}),
                    },
                },
                select: {
                    candidate: { select: { email: true } },
                },
            })
            const allowedEmails = new Set(
                recruiterApps.map((a) => a.candidate.email.trim().toLowerCase())
            )
            authorizedRecipients = validRecipients.filter((r) => {
                const ok = allowedEmails.has(r.email)
                if (!ok) unauthorizedCount++
                return ok
            })
        }

        // Check opt-outs
        const recipientEmails = authorizedRecipients.map((r) => r.email)
        const optedOutUsers = recipientEmails.length > 0
            ? await prisma.user.findMany({
                where: { email: { in: recipientEmails } },
                select: {
                    email: true,
                    marketingOptOut: true,
                    unsubscribeToken: true,
                },
            })
            : []

        const userMap = new Map(optedOutUsers.map((u) => [u.email.toLowerCase(), u]))
        const optedOutCount = authorizedRecipients.filter(
            (r) => userMap.get(r.email)?.marketingOptOut
        ).length

        if (preview) {
            const sample = authorizedRecipients[0]
            return NextResponse.json({
                preview: true,
                totalImported: candidates.length,
                validCount: validRecipients.length,
                authorizedCount: authorizedRecipients.length,
                missingNameCount,
                duplicateCount,
                invalidCount: invalidEmails.length,
                invalidEmails,
                unauthorizedCount,
                optedOutCount,
                unsupportedPlaceholders,
                sampleRendered: sample
                    ? {
                        to: sample.email,
                        name: sample.name,
                        subject: renderPersonalizedText(subjectStr, sample, { allowGenericGreeting }),
                        body: renderPersonalizedText(bodyStr, sample, { allowGenericGreeting }),
                    }
                    : null,
            })
        }

        if (authorizedRecipients.length === 0) {
            return NextResponse.json(
                {
                    error:
                        unauthorizedCount > 0
                            ? 'None of the recipients belong to your job applicants.'
                            : 'No authorized valid recipients found to send emails to.',
                },
                { status: 400 }
            )
        }

        const asyncQueue = Boolean(body.asyncQueue)

        // Load optional job context for job-specific personalization & tracked Apply Now links
        const jobRecord = jobId
            ? await prisma.job.findUnique({
                where: { id: String(jobId) },
                include: { recruiter: { include: { recruiterProfile: true } } },
            })
            : null

        // Enforce unified recipient eligibility (User opt-out + ExternalCandidate permission/suppression)
        const eligibleForSend: NormalizedCandidate[] = []
        const eligibilityMap = new Map<string, { unsubscribeToken?: string | null; source: string; externalCandidateId?: string | null }>()
        let excludedIneligibleCount = 0

        for (const candidate of authorizedRecipients) {
            const elig = await checkRecipientEligibility(candidate.email, { isTransactional: false })
            if (elig.eligible) {
                eligibleForSend.push(candidate)
                eligibilityMap.set(candidate.email, {
                    unsubscribeToken: elig.unsubscribeToken,
                    source: elig.source,
                    externalCandidateId: elig.externalCandidateId,
                })
            } else {
                excludedIneligibleCount++
            }
        }

        if (eligibleForSend.length === 0) {
            return NextResponse.json(
                {
                    error: 'No eligible recipients remain after consent, permission, and suppression checks.',
                    excludedIneligibleCount,
                },
                { status: 400 }
            )
        }

        // Create BulkEmailCampaign record
        const campaign = await prisma.bulkEmailCampaign.create({
            data: {
                createdById: request.user!.userId,
                jobId: jobRecord?.id || null,
                subject: subjectStr,
                bodyTemplate: bodyStr,
                isDraft: false,
                totalRecipients: authorizedRecipients.length,
                selectedCount: candidates.length,
                eligibleCount: eligibleForSend.length,
                excludedCount: excludedIneligibleCount,
                queuedCount: eligibleForSend.length,
                status: BulkCampaignStatus.PENDING,
            },
        })

        const appUrl = getAppUrl()

        // Queue all eligible recipient notifications in outbox
        for (const candidate of eligibleForSend) {
            const eligMeta = eligibilityMap.get(candidate.email)
            const userRecord = userMap.get(candidate.email)
            const unsubToken = eligMeta?.unsubscribeToken || userRecord?.unsubscribeToken || null
            const unsubscribeUrl = unsubToken
                ? `${appUrl}/api/email/unsubscribe?token=${unsubToken}`
                : undefined

            const recKey = createRecipientKey(candidate.email)
            const applyUrl = jobRecord
                ? `${appUrl}/api/email/track/click?t=${encodeURIComponent(
                    signTrackingToken({
                        c: campaign.id,
                        j: jobRecord.id,
                        r: recKey,
                        t: 'APPLY',
                        u: `/jobs/${jobRecord.id}`,
                    })
                )}`
                : undefined

            const enrichedExtra = {
                ...candidate.extra,
                ...(jobRecord
                    ? {
                        jobTitle: jobRecord.title,
                        companyName: jobRecord.recruiter?.recruiterProfile?.companyName || 'Hirezium Partner',
                        jobLocation: jobRecord.location,
                        jobType: jobRecord.jobType.replace('_', ' '),
                        experienceRequired: jobRecord.experience,
                        jobDescription: jobRecord.description.slice(0, 300),
                        applyUrl: applyUrl || `${appUrl}/jobs/${jobRecord.id}`,
                    }
                    : {}),
            }

            const personalizedSubject = renderPersonalizedText(
                subjectStr,
                { ...candidate, extra: enrichedExtra },
                { allowGenericGreeting }
            )
            const personalizedBody = renderPersonalizedText(
                bodyStr,
                { ...candidate, extra: enrichedExtra },
                { allowGenericGreeting }
            )
            const tpl = buildBulkEmailTemplate({
                subject: personalizedSubject,
                bodyText: personalizedBody,
                unsubscribeUrl,
            })

            // Append optional privacy-aware open pixel
            const openToken = signTrackingToken({
                c: campaign.id,
                j: jobRecord?.id,
                r: recKey,
                t: 'OPEN',
            })
            const openPixel = `<img src="${appUrl}/api/email/track/open?t=${encodeURIComponent(openToken)}" width="1" height="1" alt="" style="display:none;" />`

            await queueAndSendEmail({
                eventType: 'BULK_EMAIL',
                recipient: candidate.email,
                subject: tpl.subject,
                html: tpl.html.replace('</body>', `${openPixel}</body>`),
                text: tpl.text,
                templateId: tpl.templateId,
                isTransactional: false,
                bulkCampaignId: campaign.id,
                idempotencyKey: `bulk:${campaign.id}:${candidate.email}`,
                sendImmediately: false,
            })
        }

        // For large campaigns (> 25 recipients) or explicit asyncQueue, drain via cron worker
        if (asyncQueue || eligibleForSend.length > 25) {
            return NextResponse.json({
                message: 'Campaign queued for background processing',
                campaignId: campaign.id,
                status: 'QUEUED',
                queuedAsync: true,
                totalImported: candidates.length,
                validCount: validRecipients.length,
                queued: eligibleForSend.length,
                accepted: 0,
                sent: 0,
                sentCount: 0,
                failed: 0,
                failedCount: 0,
                skipped: excludedIneligibleCount,
                optedOutCount,
                missingNameCount,
                invalidCount: invalidEmails.length,
                duplicateCount,
                unauthorizedCount,
            }, { status: 202 })
        }

        // Small campaigns process immediately with batching & concurrency limits
        const result = await processBulkCampaignBatch(campaign.id, {
            batchSize: 10,
            concurrency: 2,
            delayMs: 300,
        })

        return NextResponse.json({
            message: 'Bulk email campaign processed',
            campaignId: campaign.id,
            status: result.status,
            totalImported: candidates.length,
            validCount: validRecipients.length,
            queued: eligibleForSend.length,
            accepted: result.sent,
            sent: result.sent,
            sentCount: result.sent, // backward compatibility
            failed: result.failed,
            failedCount: result.failed, // backward compatibility
            skipped: result.skipped + excludedIneligibleCount,
            optedOutCount,
            missingNameCount,
            invalidCount: invalidEmails.length,
            duplicateCount,
            unauthorizedCount,
            unsupportedPlaceholders,
        })
    } catch (error: any) {
        console.error('Bulk email error:', error)
        return NextResponse.json(
            { error: 'Failed to process bulk email request' },
            { status: 500 }
        )
    }
}

// PATCH /api/email/bulk - Retry only failed retryable recipients in a bulk campaign
async function retryBulkHandler(request: AuthenticatedRequest) {
    try {
        const userRole = request.user?.role
        if (userRole !== UserRole.RECRUITER && userRole !== UserRole.ADMIN) {
            return NextResponse.json({ error: 'Unauthorized Access' }, { status: 403 })
        }

        const { campaignId } = await request.json()
        if (!campaignId) {
            return NextResponse.json({ error: 'campaignId is required' }, { status: 400 })
        }

        const campaign = await prisma.bulkEmailCampaign.findUnique({
            where: { id: String(campaignId) },
        })
        if (!campaign) {
            return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
        }
        if (userRole !== UserRole.ADMIN && campaign.createdById !== request.user!.userId) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
        }

        await prisma.emailNotification.updateMany({
            where: {
                bulkCampaignId: campaign.id,
                status: EmailStatus.FAILED,
                errorClass: { notIn: ['INVALID_RECIPIENT', 'AUTH_ERROR', 'CONFIG_ERROR'] },
            },
            data: { status: EmailStatus.QUEUED, nextRetryAt: null },
        })

        const result = await processBulkCampaignBatch(campaign.id)
        return NextResponse.json({
            message: 'Retry completed',
            ...result,
            accepted: result.sent,
            sentCount: result.sent,
            failedCount: result.failed,
        })
    } catch (error) {
        console.error('Retry bulk email error:', error)
        return NextResponse.json({ error: 'Failed to retry bulk email' }, { status: 500 })
    }
}

export const POST = requireAuth(handler)
export const PATCH = requireAuth(retryBulkHandler)
