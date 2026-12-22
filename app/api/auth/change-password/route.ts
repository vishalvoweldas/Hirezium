import { NextResponse } from 'next/server'
import { requireAuth, AuthenticatedRequest } from '@/lib/middleware'
import { prisma } from '@/lib/prisma'
import { comparePassword, hashPassword, generateToken } from '@/lib/auth'
import { newPasswordSchema } from '@/lib/password-policy'
import {
    CSRF_COOKIE_NAME,
    generateCsrfToken,
    getAuthCookieOptions,
    getCsrfCookieOptions,
} from '@/lib/csrf'
import { z } from 'zod'

const changePasswordSchema = z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: newPasswordSchema,
})

async function changePasswordHandler(request: AuthenticatedRequest) {
    try {
        const body = await request.json()
        const parsed = changePasswordSchema.safeParse(body)
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message || 'Invalid input' },
                { status: 400 }
            )
        }

        const { currentPassword, newPassword } = parsed.data
        const user = await prisma.user.findUnique({
            where: { id: request.user!.userId },
        })

        if (!user) {
            return NextResponse.json({ error: 'User not found' }, { status: 404 })
        }

        const isValid = await comparePassword(currentPassword, user.password)
        if (!isValid) {
            return NextResponse.json({ error: 'Current password is incorrect' }, { status: 400 })
        }

        const hashedPassword = await hashPassword(newPassword)
        const updatedUser = await prisma.user.update({
            where: { id: user.id },
            data: {
                password: hashedPassword,
                tokenVersion: { increment: 1 },
            },
        })

        const newToken = generateToken({
            userId: updatedUser.id,
            email: updatedUser.email,
            role: updatedUser.role,
            tokenVersion: updatedUser.tokenVersion,
        })

        const response = NextResponse.json(
            {
                message: 'Password updated successfully',
            },
            { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
        )

        response.cookies.set('token', newToken, getAuthCookieOptions())
        response.cookies.set(CSRF_COOKIE_NAME, generateCsrfToken(), getCsrfCookieOptions())

        return response
    } catch (error) {
        console.error('Change password error:', error)
        return NextResponse.json({ error: 'Failed to change password' }, { status: 500 })
    }
}

export const POST = requireAuth(changePasswordHandler)
