import { prisma } from './prisma'
import { isValidEmailAddress } from './excel-parser'

export interface EligibilityCheckResult {
    eligible: boolean
    reason?: string
    source: 'REGISTERED' | 'EXTERNAL' | 'UNLISTED'
    unsubscribeToken?: string | null
    userId?: string | null
    externalCandidateId?: string | null
}

/**
 * Pure decision helper (easy to unit-test without DB).
 * Never treats missing/unknown consent as permission for external candidates.
 */
export function evaluateEligibilityState(params: {
    email: string
    user?: { id: string; marketingOptOut: boolean; unsubscribeToken?: string | null } | null
    external?: {
        id: string
        contactPermission: boolean
        unsubscribed: boolean
        unsubscribeToken?: string | null
    } | null
    isTransactional?: boolean
}): EligibilityCheckResult {
    const normalizedEmail = (params.email || '').trim().toLowerCase()
    if (!normalizedEmail || !isValidEmailAddress(normalizedEmail)) {
        return { eligible: false, reason: 'INVALID_EMAIL', source: 'UNLISTED' }
    }

    // Transactional account/application/security emails bypass marketing opt-out
    if (params.isTransactional) {
        return {
            eligible: true,
            source: params.user ? 'REGISTERED' : params.external ? 'EXTERNAL' : 'UNLISTED',
            userId: params.user?.id || null,
            externalCandidateId: params.external?.id || null,
        }
    }

    // Check suppression across BOTH User and ExternalCandidate records
    if (params.user?.marketingOptOut) {
        return {
            eligible: false,
            reason: 'USER_OPTED_OUT',
            source: 'REGISTERED',
            userId: params.user.id,
            unsubscribeToken: params.user.unsubscribeToken || null,
        }
    }

    if (params.external?.unsubscribed) {
        return {
            eligible: false,
            reason: 'EXTERNAL_UNSUBSCRIBED',
            source: 'EXTERNAL',
            externalCandidateId: params.external.id,
            unsubscribeToken: params.external.unsubscribeToken || null,
        }
    }

    // If registered user exists (and did not opt out), eligible
    if (params.user) {
        return {
            eligible: true,
            source: 'REGISTERED',
            userId: params.user.id,
            externalCandidateId: params.external?.id || null,
            unsubscribeToken: params.user.unsubscribeToken || params.external?.unsubscribeToken || null,
        }
    }

    // If ONLY an external candidate record exists, require explicit contactPermission === true
    if (params.external) {
        if (params.external.contactPermission !== true) {
            return {
                eligible: false,
                reason: 'NO_CONTACT_PERMISSION',
                source: 'EXTERNAL',
                externalCandidateId: params.external.id,
                unsubscribeToken: params.external.unsubscribeToken || null,
            }
        }
        return {
            eligible: true,
            source: 'EXTERNAL',
            externalCandidateId: params.external.id,
            unsubscribeToken: params.external.unsubscribeToken || null,
        }
    }

    // Unlisted email (e.g. direct admin Excel upload) — eligible for admin-approved send
    return {
        eligible: true,
        source: 'UNLISTED',
    }
}

/**
 * Live database eligibility check called before queueing AND immediately before SMTP send.
 */
export async function checkRecipientEligibility(
    email: string,
    options: { isTransactional?: boolean } = {}
): Promise<EligibilityCheckResult> {
    const normalizedEmail = (email || '').trim().toLowerCase()
    if (!normalizedEmail || !isValidEmailAddress(normalizedEmail)) {
        return { eligible: false, reason: 'INVALID_EMAIL', source: 'UNLISTED' }
    }

    const [user, external] = await Promise.all([
        prisma.user.findFirst({
            where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
            select: { id: true, marketingOptOut: true, unsubscribeToken: true },
        }),
        prisma.externalCandidate.findUnique({
            where: { email: normalizedEmail },
            select: {
                id: true,
                contactPermission: true,
                unsubscribed: true,
                unsubscribeToken: true,
            },
        }),
    ])

    return evaluateEligibilityState({
        email: normalizedEmail,
        user,
        external,
        isTransactional: options.isTransactional,
    })
}
