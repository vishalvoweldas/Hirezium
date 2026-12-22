import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { comparePassword, generateToken } from '@/lib/auth'
import { loginSchema } from '@/lib/validation'
import { ApprovalStatus } from '@prisma/client'
import { getClientIp, enforceRateLimits, buildRateLimitResponse } from '@/lib/rate-limit'
import {
    CSRF_COOKIE_NAME,
    generateCsrfToken,
    getAuthCookieOptions,
    getCsrfCookieOptions,
} from '@/lib/csrf'
import {
    MFA_CHALLENGE_COOKIE,
    MFA_CHALLENGE_TTL_SECONDS,
    generateChallengeToken,
    getMfaChallengeCookieOptions,
    isMfaEnforcementEnabledForRole,
} from '@/lib/mfa'

export async function POST(request: NextRequest) {
    try {
        const body = await request.json()

        // Validate input
        const validatedData = loginSchema.parse(body)
        const normalizedEmail = validatedData.email.trim().toLowerCase()
        const clientIp = getClientIp(request)

        // Per-IP and per-account+IP rate limiting (neutral 429 prevents account enumeration)
        const limit = await enforceRateLimits([
            {
                identifier: clientIp,
                rule: { namespace: 'auth:login:ip', limit: 20, windowMs: 15 * 60 * 1000 },
            },
            {
                identifier: `${clientIp}:${normalizedEmail}`,
                rule: { namespace: 'auth:login:ip_acct', limit: 10, windowMs: 15 * 60 * 1000 },
            },
        ])
        if (!limit.allowed) {
            return buildRateLimitResponse(
                limit,
                'Too many login attempts. Please wait a few minutes before trying again.'
            )
        }

        // Find user (case-insensitive to support any legacy mixed-case accounts)
        const user = await prisma.user.findFirst({
            where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
            include: {
                candidateProfile: true,
                recruiterProfile: true,
            },
        })

        if (!user) {
            return NextResponse.json(
                { error: 'Invalid email or password' },
                { status: 401 }
            )
        }

        // Verify password
        const isValidPassword = await comparePassword(
            validatedData.password,
            user.password
        )

        if (!isValidPassword) {
            return NextResponse.json(
                { error: 'Invalid email or password' },
                { status: 401 }
            )
        }

        // Check approval status for recruiters
        if (user.role === 'RECRUITER' && user.approvalStatus !== ApprovalStatus.APPROVED) {
            return NextResponse.json(
                {
                    error: 'Your account is pending approval',
                    status: user.approvalStatus,
                },
                { status: 403 }
            )
        }

        // Privileged MFA gate: NEVER issue a full session cookie before MFA succeeds.
        const mustEnrollMfa = !user.mfaEnabled && isMfaEnforcementEnabledForRole(user.role)
        if (user.mfaEnabled || mustEnrollMfa) {
            const { rawToken, tokenHash } = generateChallengeToken()
            const purpose = user.mfaEnabled ? 'VERIFY' : 'ENROLL'
            await prisma.mfaChallenge.create({
                data: {
                    tokenHash,
                    userId: user.id,
                    purpose,
                    expiresAt: new Date(Date.now() + MFA_CHALLENGE_TTL_SECONDS * 1000),
                },
            })

            const challengeResponse = NextResponse.json(
                {
                    mfaRequired: true,
                    enrollmentRequired: purpose === 'ENROLL',
                    role: user.role,
                    message:
                        purpose === 'ENROLL'
                            ? 'MFA enrollment is required to complete sign-in.'
                            : 'Multi-factor verification is required to complete sign-in.',
                },
                {
                    status: 200,
                    headers: { 'Cache-Control': 'private, no-store, max-age=0' },
                }
            )
            // Ensure no stale full session cookie remains
            challengeResponse.cookies.set('token', '', getAuthCookieOptions(0))
            challengeResponse.cookies.set(
                MFA_CHALLENGE_COOKIE,
                rawToken,
                getMfaChallengeCookieOptions()
            )
            return challengeResponse
        }

        // Generate JWT token
        const token = generateToken({
            userId: user.id,
            email: user.email,
            role: user.role,
            tokenVersion: user.tokenVersion,
        })

        // Prepare user data
        const userData = {
            id: user.id,
            email: user.email,
            role: user.role,
            approvalStatus: user.approvalStatus,
            profile: user.candidateProfile || user.recruiterProfile,
        }

        // Create cookie-only response (never expose JWT in JSON response body)
        const response = NextResponse.json(
            {
                message: 'Login successful',
                user: userData,
            },
            {
                status: 200,
                headers: { 'Cache-Control': 'private, no-store, max-age=0' },
            }
        )

        // Set HttpOnly auth cookie and separate double-submit CSRF cookie
        response.cookies.set('token', token, getAuthCookieOptions())
        response.cookies.set(CSRF_COOKIE_NAME, generateCsrfToken(), getCsrfCookieOptions())

        return response
    } catch (error: any) {
        console.error('Login error:', error)

        if (error.name === 'ZodError') {
            return NextResponse.json(
                { error: 'Invalid input', details: error.issues },
                { status: 400 }
            )
        }

        return NextResponse.json(
            { error: 'Login failed' },
            { status: 500 }
        )
    }
}
