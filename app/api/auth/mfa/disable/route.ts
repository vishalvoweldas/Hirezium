import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireAuth, AuthenticatedRequest } from '@/lib/middleware'
import { comparePassword } from '@/lib/auth'
import {
    decryptMfaSecret,
    verifyTotp,
    isMfaEnforcementEnabledForRole,
} from '@/lib/mfa'
import { logSecurityEvent } from '@/lib/audit-log'
import { CSRF_COOKIE_NAME, getAuthCookieOptions, getCsrfCookieOptions } from '@/lib/csrf'

const disableSchema = z.object({
    password: z.string().min(1, 'Current password is required'),
    code: z.string().trim().min(6).max(10),
})

/**
 * POST /api/auth/mfa/disable
 * Requires password + valid TOTP code. Blocked for roles with mandatory MFA enforcement.
 * Increments tokenVersion on disablement to invalidate existing sessions.
 */
async function disableMfaHandler(request: AuthenticatedRequest) {
    try {
        if (isMfaEnforcementEnabledForRole(request.user!.role)) {
            return NextResponse.json(
                { error: 'MFA is mandatory for your role and cannot be disabled.' },
                { status: 403 }
            )
        }

        const body = await request.json().catch(() => null)
        const parsed = disableSchema.safeParse(body)
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || 'Password and valid TOTP code are required.' },
                { status: 400 }
            )
        }

        const user = await prisma.user.findUnique({ where: { id: request.user!.userId } })
        if (!user || !user.mfaEnabled || !user.mfaSecretEncrypted) {
            return NextResponse.json({ error: 'MFA is not enabled.' }, { status: 400 })
        }

        const pwOk = await comparePassword(parsed.data.password, user.password)
        if (!pwOk) {
            return NextResponse.json({ error: 'Incorrect password.' }, { status: 403 })
        }

        const secret = decryptMfaSecret(user.mfaSecretEncrypted)
        const totpOk = verifyTotp(secret, parsed.data.code, user.mfaLastVerifiedStep)
        if (!totpOk.valid) {
            return NextResponse.json({ error: 'Invalid authenticator code.' }, { status: 401 })
        }

        await prisma.$transaction(async (tx) => {
            await tx.user.update({
                where: { id: user.id },
                data: {
                    mfaEnabled: false,
                    mfaSecretEncrypted: null,
                    mfaEnabledAt: null,
                    mfaLastVerifiedStep: null,
                    tokenVersion: { increment: 1 },
                },
            })
            await tx.mfaRecoveryCode.deleteMany({ where: { userId: user.id } })
        })

        logSecurityEvent({
            action: 'ADMIN_MFA_DISABLED',
            actorId: user.id,
            actorRole: user.role,
            targetType: 'User',
            targetId: user.id,
        })

        const response = NextResponse.json({ message: 'MFA disabled. Please sign in again.' })
        response.cookies.set('token', '', getAuthCookieOptions(0))
        response.cookies.set(CSRF_COOKIE_NAME, '', { ...getCsrfCookieOptions(), maxAge: 0 })
        return response
    } catch (error) {
        console.error('MFA disable error:', error instanceof Error ? error.message : 'unknown')
        return NextResponse.json({ error: 'Failed to disable MFA' }, { status: 500 })
    }
}

export const POST = requireAuth(disableMfaHandler)
