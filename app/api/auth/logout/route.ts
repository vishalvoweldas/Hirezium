import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyToken } from '@/lib/auth'
import { getTokenFromRequest } from '@/lib/middleware'
import {
    CSRF_COOKIE_NAME,
    getAuthCookieOptions,
    getCsrfCookieOptions,
} from '@/lib/csrf'
import { logSecurityEvent } from '@/lib/audit-log'

/**
 * POST /api/auth/logout
 * Clears the HttpOnly authentication cookie and CSRF cookie on the current browser.
 * Pass { global: true } to explicitly increment tokenVersion and revoke all sessions.
 */
export async function POST(request: NextRequest) {
    try {
        const body = await request.json().catch(() => ({}))
        const globalSignOut = body?.global === true

        const token = getTokenFromRequest(request)
        const payload = token ? verifyToken(token) : null

        if (globalSignOut && payload?.userId) {
            await prisma.user.update({
                where: { id: payload.userId },
                data: { tokenVersion: { increment: 1 } },
            })
            logSecurityEvent({
                action: 'AUTH_LOGOUT_GLOBAL',
                actorId: payload.userId,
                actorRole: payload.role,
                targetType: 'User',
                targetId: payload.userId,
            })
        } else if (payload?.userId) {
            logSecurityEvent({
                action: 'AUTH_LOGOUT',
                actorId: payload.userId,
                actorRole: payload.role,
                targetType: 'User',
                targetId: payload.userId,
            })
        }

        const response = NextResponse.json(
            { message: globalSignOut ? 'Signed out from all devices' : 'Logged out successfully' },
            { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
        )

        response.cookies.set('token', '', getAuthCookieOptions(0))
        response.cookies.set(CSRF_COOKIE_NAME, '', {
            ...getCsrfCookieOptions(),
            maxAge: 0,
        })

        return response
    } catch (error) {
        console.error('Logout error:', error)
        const response = NextResponse.json({ message: 'Logged out' })
        response.cookies.set('token', '', getAuthCookieOptions(0))
        response.cookies.set(CSRF_COOKIE_NAME, '', {
            ...getCsrfCookieOptions(),
            maxAge: 0,
        })
        return response
    }
}
