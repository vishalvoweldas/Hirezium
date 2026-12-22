import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { generateToken } from '@/lib/auth'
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
    hashRecoveryCode,
    hashToken,
    getMfaChallengeCookieOptions,
} from '@/lib/mfa'
import { getClientIp, enforceRateLimits, buildRateLimitResponse } from '@/lib/rate-limit'
import { logSecurityEvent } from '@/lib/audit-log'

const verifySchema = z.object({
    code: z.string().trim().min(6).max(20),
    isRecoveryCode: z.boolean().optional(),
})

/**
 * POST /api/auth/mfa/verify
 * Validates an active short-lived HttpOnly `hz_mfa_challenge` cookie (purpose === 'VERIFY')
 * using either a replay-protected TOTP code OR an atomic single-use recovery code.
 * Only upon success does this route issue the full HttpOnly `token` session cookie.
 */
export async function POST(request: NextRequest) {
    try {
        const clientIp = getClientIp(request)
        const challengeRaw = request.cookies.get(MFA_CHALLENGE_COOKIE)?.value
        if (!challengeRaw) {
            return NextResponse.json({ error: 'MFA challenge required. Please sign in again.' }, { status: 401 })
        }

        const body = await request.json().catch(() => null)
        const parsed = verifySchema.safeParse(body)
        if (!parsed.success) {
            return NextResponse.json({ error: 'Valid verification code is required.' }, { status: 400 })
        }

        const challengeHash = hashToken(challengeRaw)
        const challenge = await prisma.mfaChallenge.findUnique({
            where: { tokenHash: challengeHash },
            include: {
                user: {
                    include: { candidateProfile: true, recruiterProfile: true },
                },
            },
        })

        if (
            !challenge ||
            challenge.purpose !== 'VERIFY' ||
            challenge.consumedAt ||
            challenge.expiresAt <= new Date() ||
            challenge.attempts >= MFA_MAX_CHALLENGE_ATTEMPTS
        ) {
            return NextResponse.json({ error: 'MFA challenge expired or invalid. Please sign in again.' }, { status: 401 })
        }

        const limit = await enforceRateLimits([
            {
                identifier: `${clientIp}:${challenge.userId}`,
                rule: { namespace: 'auth:mfa:verify:user', limit: 5, windowMs: 15 * 60 * 1000 },
            },
        ])
        if (!limit.allowed) {
            return buildRateLimitResponse(limit, 'Too many MFA verification attempts. Please wait a few minutes.')
        }

        const user = challenge.user
        if (!user.mfaEnabled || !user.mfaSecretEncrypted) {
            return NextResponse.json({ error: 'MFA is not configured for this account.' }, { status: 400 })
        }

        const now = new Date()
        let verified = false
        let usedRecovery = false
        let matchedStep: number | null = null

        if (parsed.data.isRecoveryCode) {
            const codeHash = hashRecoveryCode(parsed.data.code)
            // Atomic single-use claim prevents concurrent double-consumption
            const claimed = await prisma.mfaRecoveryCode.updateMany({
                where: {
                    userId: user.id,
                    codeHash,
                    usedAt: null,
                },
                data: { usedAt: now },
            })
            if (claimed.count === 1) {
                verified = true
                usedRecovery = true
            }
        } else {
            const secret = decryptMfaSecret(user.mfaSecretEncrypted)
            const check = verifyTotp(secret, parsed.data.code, user.mfaLastVerifiedStep)
            if (check.valid && check.matchedStep !== null) {
                verified = true
                matchedStep = check.matchedStep
            }
        }

        if (!verified) {
            const nextAttempts = challenge.attempts + 1
            await prisma.mfaChallenge.update({
                where: { id: challenge.id },
                data: {
                    attempts: nextAttempts,
                    ...(nextAttempts >= MFA_MAX_CHALLENGE_ATTEMPTS ? { consumedAt: now } : {}),
                },
            })
            logSecurityEvent({
                action: 'ADMIN_MFA_VERIFICATION_FAILED',
                actorId: user.id,
                actorRole: user.role,
                targetType: 'User',
                targetId: user.id,
                metadata: { method: parsed.data.isRecoveryCode ? 'recovery' : 'totp', attempts: nextAttempts },
            })
            return NextResponse.json(
                { error: 'Invalid verification code.' },
                { status: 401 }
            )
        }

        // Atomic single-use challenge consumption
        const consumed = await prisma.mfaChallenge.updateMany({
            where: {
                id: challenge.id,
                consumedAt: null,
            },
            data: { consumedAt: now },
        })
        if (consumed.count !== 1) {
            return NextResponse.json({ error: 'MFA challenge has already been used.' }, { status: 401 })
        }

        if (matchedStep !== null) {
            await prisma.user.update({
                where: { id: user.id },
                data: { mfaLastVerifiedStep: matchedStep },
            })
        }

        logSecurityEvent({
            action: usedRecovery ? 'ADMIN_MFA_RECOVERY_USED' : 'ADMIN_MFA_VERIFICATION_SUCCESS',
            actorId: user.id,
            actorRole: user.role,
            targetType: 'User',
            targetId: user.id,
        })

        const fullToken = generateToken({
            userId: user.id,
            email: user.email,
            role: user.role,
            tokenVersion: user.tokenVersion,
        })

        const response = NextResponse.json(
            {
                message: 'Verification successful',
                usedRecoveryCode: usedRecovery,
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
        console.error('MFA verify error:', error instanceof Error ? error.message : 'unknown')
        return NextResponse.json({ error: 'MFA verification failed' }, { status: 500 })
    }
}
