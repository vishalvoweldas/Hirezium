import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { hashPassword } from '@/lib/auth'
import { newPasswordSchema } from '@/lib/password-policy'
import { getClientIp, enforceRateLimits, buildRateLimitResponse } from '@/lib/rate-limit'
import { z } from 'zod'
import crypto from 'crypto'

const resetPasswordSchema = z.object({
    token: z.string().min(10, 'Invalid password reset token'),
    password: newPasswordSchema,
})

export async function POST(request: NextRequest) {
    try {
        const clientIp = getClientIp(request)
        const limit = await enforceRateLimits([
            {
                identifier: clientIp,
                rule: { namespace: 'auth:reset:ip', limit: 10, windowMs: 15 * 60 * 1000 },
            },
        ])
        if (!limit.allowed) {
            return buildRateLimitResponse(
                limit,
                'Too many password reset attempts. Please wait a few minutes before trying again.'
            )
        }

        const body = await request.json()
        const parsed = resetPasswordSchema.safeParse(body)
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || 'Token and valid new password are required' },
                { status: 400 }
            )
        }

        const { token, password } = parsed.data

        // Hash the incoming token to compare with the stored hash
        const hashedToken = crypto
            .createHash('sha256')
            .update(token.trim())
            .digest('hex')

        const user = await prisma.user.findFirst({
            where: {
                resetPasswordToken: hashedToken,
                resetPasswordExpiresAt: {
                    gt: new Date(),
                },
            },
            select: { id: true },
        })

        if (!user) {
            return NextResponse.json(
                { error: 'Invalid, expired, or already used password reset link. Please request a new one.' },
                { status: 400 }
            )
        }

        const hashedPassword = await hashPassword(password)

        // Update password, clear single-use token, and increment tokenVersion to invalidate existing sessions
        await prisma.user.update({
            where: { id: user.id },
            data: {
                password: hashedPassword,
                resetPasswordToken: null,
                resetPasswordExpiresAt: null,
                resetPasswordRequestedAt: null,
                tokenVersion: { increment: 1 },
            },
        })

        return NextResponse.json({
            message: 'Password has been reset successfully. You can now log in with your new password.',
        })
    } catch (error) {
        console.error('Reset password error:', error)
        return NextResponse.json(
            { error: 'Failed to reset password' },
            { status: 500 }
        )
    }
}
