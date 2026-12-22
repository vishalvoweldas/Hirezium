import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyToken } from '@/lib/auth'
import { getTokenFromRequest } from '@/lib/middleware'
import {
    MFA_CHALLENGE_COOKIE,
    generateTotpSecret,
    encryptMfaSecret,
    buildOtpauthUri,
    hashToken,
} from '@/lib/mfa'
import { getClientIp, enforceRateLimits, buildRateLimitResponse } from '@/lib/rate-limit'
import { logSecurityEvent } from '@/lib/audit-log'

/**
 * Resolves the target user for MFA enrollment from EITHER:
 * 1. An active short-lived HttpOnly `hz_mfa_challenge` cookie (purpose === 'ENROLL'), OR
 * 2. An already-authenticated session cookie/token.
 */
async function resolveEnrollmentUser(request: NextRequest) {
    const challengeRaw = request.cookies.get(MFA_CHALLENGE_COOKIE)?.value
    if (challengeRaw) {
        const challenge = await prisma.mfaChallenge.findUnique({
            where: { tokenHash: hashToken(challengeRaw) },
            include: { user: { select: { id: true, email: true, role: true, mfaEnabled: true } } },
        })
        if (
            !challenge ||
            challenge.purpose !== 'ENROLL' ||
            challenge.consumedAt ||
            challenge.expiresAt <= new Date()
        ) {
            return null
        }
        return { user: challenge.user, challengeId: challenge.id }
    }

    const token = getTokenFromRequest(request)
    const payload = token ? verifyToken(token) : null
    if (!payload) return null
    const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: { id: true, email: true, role: true, mfaEnabled: true, tokenVersion: true },
    })
    if (!user || user.tokenVersion !== payload.tokenVersion) return null
    return { user, challengeId: null }
}

/**
 * POST /api/auth/mfa/enroll
 * Generates a fresh TOTP secret, stores it encrypted (AES-256-GCM), and keeps
 * `mfaEnabled: false` until confirmed with a valid 6-digit authenticator code.
 */
export async function POST(request: NextRequest) {
    try {
        const clientIp = getClientIp(request)
        const limit = await enforceRateLimits([
            {
                identifier: clientIp,
                rule: { namespace: 'auth:mfa:enroll:ip', limit: 10, windowMs: 15 * 60 * 1000 },
            },
        ])
        if (!limit.allowed) {
            return buildRateLimitResponse(limit, 'Too many MFA enrollment attempts. Please try again later.')
        }

        const resolved = await resolveEnrollmentUser(request)
        if (!resolved) {
            return NextResponse.json({ error: 'Unauthorized - Valid enrollment session required' }, { status: 401 })
        }

        if (resolved.user.mfaEnabled) {
            return NextResponse.json({ error: 'MFA is already enabled on this account.' }, { status: 409 })
        }

        const secret = generateTotpSecret()
        const encrypted = encryptMfaSecret(secret)

        await prisma.user.update({
            where: { id: resolved.user.id },
            data: { mfaSecretEncrypted: encrypted },
        })

        logSecurityEvent({
            action: 'ADMIN_MFA_ENROLLMENT_STARTED',
            actorId: resolved.user.id,
            actorRole: resolved.user.role,
            targetType: 'User',
            targetId: resolved.user.id,
        })

        const otpauthUri = buildOtpauthUri({
            secret,
            accountEmail: resolved.user.email,
            issuer: 'Hirezium',
        })

        return NextResponse.json(
            {
                otpauthUri,
                secret, // Displayed ONCE during enrollment so authenticator apps can be configured manually
                issuer: 'Hirezium',
                accountEmail: resolved.user.email,
            },
            { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
        )
    } catch (error) {
        console.error('MFA enroll error:', error instanceof Error ? error.message : 'unknown')
        return NextResponse.json({ error: 'Failed to start MFA enrollment' }, { status: 500 })
    }
}
