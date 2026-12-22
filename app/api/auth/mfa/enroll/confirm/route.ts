import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { generateToken, verifyToken } from '@/lib/auth'
import { getTokenFromRequest } from '@/lib/middleware'
import {
    CSRF_COOKIE_NAME,
    generateCsrfToken,
    getAuthCookieOptions,
    getCsrfCookieOptions,
} from '@/lib/csrf'
import {
    MFA_CHALLENGE_COOKIE,
    MFA_MAX_CHALLENGE_ATTEMPTS,
    decryptMfaSecret,
    verifyTotp,
    generateRecoveryCodes,
    hashRecoveryCode,
    hashToken,
    getMfaChallengeCookieOptions,
} from '@/lib/mfa'
import { getClientIp, enforceRateLimits, buildRateLimitResponse } from '@/lib/rate-limit'
import { logSecurityEvent } from '@/lib/audit-log'

const confirmSchema = z.object({
    code: z.string().trim().min(6).max(10),
})

/**
 * POST /api/auth/mfa/enroll/confirm
 * Verifies the first 6-digit TOTP code, enables MFA, generates 10 single-use
 * recovery codes (returned ONCE), consumes any ENROLL challenge, and issues
 * a full HttpOnly authenticated session cookie.
 */
export async function POST(request: NextRequest) {
    try {
        const clientIp = getClientIp(request)
        const limit = await enforceRateLimits([
            {
                identifier: clientIp,
                rule: { namespace: 'auth:mfa:confirm:ip', limit: 10, windowMs: 15 * 60 * 1000 },
            },
        ])
        if (!limit.allowed) {
            return buildRateLimitResponse(limit, 'Too many verification attempts. Please try again later.')
        }

        const body = await request.json().catch(() => null)
        const parsed = confirmSchema.safeParse(body)
        if (!parsed.success) {
            return NextResponse.json({ error: 'A valid 6-digit authenticator code is required.' }, { status: 400 })
        }

        const challengeRaw = request.cookies.get(MFA_CHALLENGE_COOKIE)?.value
        let userId: string | null = null
        let challengeId: string | null = null

        if (challengeRaw) {
            const challenge = await prisma.mfaChallenge.findUnique({
                where: { tokenHash: hashToken(challengeRaw) },
            })
            if (
                !challenge ||
                challenge.purpose !== 'ENROLL' ||
                challenge.consumedAt ||
                challenge.expiresAt <= new Date() ||
                challenge.attempts >= MFA_MAX_CHALLENGE_ATTEMPTS
            ) {
                return NextResponse.json({ error: 'Enrollment session expired. Please sign in again.' }, { status: 401 })
            }
            userId = challenge.userId
            challengeId = challenge.id
        } else {
            const token = getTokenFromRequest(request)
            const payload = token ? verifyToken(token) : null
            if (!payload) {
                return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
            }
            userId = payload.userId
        }

        const user = await prisma.user.findUnique({
            where: { id: userId },
            include: { candidateProfile: true, recruiterProfile: true },
        })
        if (!user || !user.mfaSecretEncrypted) {
            return NextResponse.json({ error: 'No pending MFA enrollment found.' }, { status: 400 })
        }
        if (user.mfaEnabled) {
            return NextResponse.json({ error: 'MFA is already enabled.' }, { status: 409 })
        }

        const secret = decryptMfaSecret(user.mfaSecretEncrypted)
        const check = verifyTotp(secret, parsed.data.code, null)

        if (!check.valid || check.matchedStep === null) {
            if (challengeId) {
                await prisma.mfaChallenge.update({
                    where: { id: challengeId },
                    data: { attempts: { increment: 1 } },
                })
            }
            logSecurityEvent({
                action: 'ADMIN_MFA_VERIFICATION_FAILED',
                actorId: user.id,
                actorRole: user.role,
                targetType: 'User',
                targetId: user.id,
                metadata: { stage: 'enroll_confirm' },
            })
            return NextResponse.json({ error: 'Invalid authenticator code. Please try again.' }, { status: 401 })
        }

        const recoveryCodes = generateRecoveryCodes(10)
        const now = new Date()

        await prisma.$transaction(async (tx) => {
            await tx.user.update({
                where: { id: user.id },
                data: {
                    mfaEnabled: true,
                    mfaEnabledAt: now,
                    mfaLastVerifiedStep: check.matchedStep,
                },
            })
            await tx.mfaRecoveryCode.deleteMany({ where: { userId: user.id } })
            await tx.mfaRecoveryCode.createMany({
                data: recoveryCodes.map((code) => ({
                    userId: user.id,
                    codeHash: hashRecoveryCode(code),
                })),
            })
            if (challengeId) {
                await tx.mfaChallenge.update({
                    where: { id: challengeId },
                    data: { consumedAt: now },
                })
            }
        })

        logSecurityEvent({
            action: 'ADMIN_MFA_ENROLLED',
            actorId: user.id,
            actorRole: user.role,
            targetType: 'User',
            targetId: user.id,
            metadata: { recoveryCodeCount: recoveryCodes.length },
        })

        const fullToken = generateToken({
            userId: user.id,
            email: user.email,
            role: user.role,
            tokenVersion: user.tokenVersion,
        })

        const response = NextResponse.json(
            {
                message: 'MFA enabled successfully. Save your recovery codes securely — they will not be shown again.',
                recoveryCodes,
                user: {
                    id: user.id,
                    email: user.email,
                    role: user.role,
                    approvalStatus: user.approvalStatus,
                    profile: user.candidateProfile || user.recruiterProfile,
                },
            },
            { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
        )

        response.cookies.set(MFA_CHALLENGE_COOKIE, '', getMfaChallengeCookieOptions(0))
        response.cookies.set('token', fullToken, getAuthCookieOptions())
        response.cookies.set(CSRF_COOKIE_NAME, generateCsrfToken(), getCsrfCookieOptions())
        return response
    } catch (error) {
        console.error('MFA enroll confirm error:', error instanceof Error ? error.message : 'unknown')
        return NextResponse.json({ error: 'Failed to confirm MFA enrollment' }, { status: 500 })
    }
}
