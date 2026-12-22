import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { sendPasswordResetEmail, getAppUrl } from '@/lib/email'
import { getClientIp, enforceRateLimits, buildRateLimitResponse } from '@/lib/rate-limit'
import { z } from 'zod'
import crypto from 'crypto'

const forgotPasswordSchema = z.object({
    email: z.string().trim().email('Please enter a valid email address'),
})

const RESEND_COOLDOWN_MS = 60 * 1000

const NEUTRAL_RESPONSE = {
    message: 'If an account exists for this email, password reset instructions will be sent.',
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const parsed = forgotPasswordSchema.safeParse(body)
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || 'Valid email is required' },
                { status: 400 }
            )
        }

        const normalizedEmail = parsed.data.email.toLowerCase()
        const clientIp = getClientIp(request)

        const limit = await enforceRateLimits([
            {
                identifier: clientIp,
                rule: { namespace: 'auth:forgot:ip', limit: 10, windowMs: 15 * 60 * 1000 },
            },
            {
                identifier: `${clientIp}:${normalizedEmail}`,
                rule: { namespace: 'auth:forgot:ip_acct', limit: 5, windowMs: 15 * 60 * 1000 },
            },
        ])
        if (!limit.allowed) {
            return buildRateLimitResponse(
                limit,
                'Too many password reset requests. Please wait a few minutes before trying again.'
            )
        }

        const user = await prisma.user.findFirst({
            where: {
                email: {
                    equals: normalizedEmail,
                    mode: 'insensitive',
                },
            },
            select: {
                id: true,
                email: true,
                resetPasswordRequestedAt: true,
            },
        })

        // Security: Do not reveal whether the account exists
        if (!user) {
            return NextResponse.json(NEUTRAL_RESPONSE)
        }

        // Enforce 60-second resend cooldown per account
        if (user.resetPasswordRequestedAt) {
            const elapsed = Date.now() - new Date(user.resetPasswordRequestedAt).getTime()
            if (elapsed < RESEND_COOLDOWN_MS) {
                return NextResponse.json(NEUTRAL_RESPONSE)
            }
        }

        // Generate cryptographically secure token; store only SHA-256 hash
        const resetToken = crypto.randomBytes(32).toString('hex')
        const hashedToken = crypto
            .createHash('sha256')
            .update(resetToken)
            .digest('hex')

        const now = new Date()
        const expiresAt = new Date(now.getTime() + 30 * 60 * 1000)

        await prisma.user.update({
            where: { id: user.id },
            data: {
                resetPasswordToken: hashedToken,
                resetPasswordExpiresAt: expiresAt,
                resetPasswordRequestedAt: now,
            },
        })

        const appUrl = getAppUrl()
        const resetLink = `${appUrl}/auth/reset-password?token=${resetToken}`

        // Dispatch through centralized outbox (logs & retries safely; never exposes token)
        const dispatch = await sendPasswordResetEmail(user.email, resetLink, user.id)
        if (!dispatch.accepted) {
            console.error(
                `[ForgotPassword] Outbox notification ${dispatch.notificationId} failed (${dispatch.errorClass}): ${dispatch.error}`
            )
        }

        return NextResponse.json(NEUTRAL_RESPONSE)
    } catch (error) {
        console.error('Forgot password error:', error)
        return NextResponse.json(
            { error: 'Failed to process request. Please try again.' },
            { status: 500 }
        )
    }
}
