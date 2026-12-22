import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireAuth, AuthenticatedRequest } from '@/lib/middleware'
import { comparePassword } from '@/lib/auth'
import {
    decryptMfaSecret,
    verifyTotp,
    generateRecoveryCodes,
    hashRecoveryCode,
} from '@/lib/mfa'
import { logSecurityEvent } from '@/lib/audit-log'

const regenSchema = z.object({
    password: z.string().min(1, 'Current password is required'),
    code: z.string().trim().min(6).max(10),
})

/**
 * POST /api/auth/mfa/recovery-codes
 * Regenerates 10 single-use recovery codes after password + TOTP reauthentication.
 * Invalidates all previously issued recovery codes.
 */
async function regenerateRecoveryCodesHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json().catch(() => null)
        const parsed = regenSchema.safeParse(body)
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || 'Password and valid TOTP code are required.' },
                { status: 400 }
            )
        }

        const user = await prisma.user.findUnique({ where: { id: request.user!.userId } })
        if (!user || !user.mfaEnabled || !user.mfaSecretEncrypted) {
            return NextResponse.json({ error: 'MFA is not enabled on this account.' }, { status: 400 })
        }

        const pwOk = await comparePassword(parsed.data.password, user.password)
        if (!pwOk) {
            return NextResponse.json({ error: 'Incorrect password.' }, { status: 403 })
        }

        const secret = decryptMfaSecret(user.mfaSecretEncrypted)
        const check = verifyTotp(secret, parsed.data.code, user.mfaLastVerifiedStep)
        if (!check.valid || check.matchedStep === null) {
            return NextResponse.json({ error: 'Invalid authenticator code.' }, { status: 401 })
        }

        const recoveryCodes = generateRecoveryCodes(10)
        await prisma.$transaction(async (tx) => {
            await tx.user.update({
                where: { id: user.id },
                data: { mfaLastVerifiedStep: check.matchedStep },
            })
            await tx.mfaRecoveryCode.deleteMany({ where: { userId: user.id } })
            await tx.mfaRecoveryCode.createMany({
                data: recoveryCodes.map((code) => ({
                    userId: user.id,
                    codeHash: hashRecoveryCode(code),
                })),
            })
        })

        logSecurityEvent({
            action: 'ADMIN_MFA_RECOVERY_CODES_REGENERATED',
            actorId: user.id,
            actorRole: user.role,
            targetType: 'User',
            targetId: user.id,
            metadata: { count: recoveryCodes.length },
        })

        return NextResponse.json(
            {
                message: 'New recovery codes generated. Previous codes have been invalidated.',
                recoveryCodes,
            },
            { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
        )
    } catch (error) {
        console.error('MFA recovery regeneration error:', error instanceof Error ? error.message : 'unknown')
        return NextResponse.json({ error: 'Failed to regenerate recovery codes' }, { status: 500 })
    }
}

export const POST = requireAuth(regenerateRecoveryCodesHandler)
