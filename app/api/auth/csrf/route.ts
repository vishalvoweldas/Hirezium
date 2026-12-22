import { NextRequest, NextResponse } from 'next/server'
import { CSRF_COOKIE_NAME, generateCsrfToken, getCsrfCookieOptions } from '@/lib/csrf'

export const dynamic = 'force-dynamic'

/**
 * GET /api/auth/csrf
 * Ensures the browser holds a valid double-submit CSRF cookie and returns the token value.
 * Safe non-credential token: never grants authentication on its own.
 */
export async function GET(request: NextRequest) {
    const existing = request.cookies.get(CSRF_COOKIE_NAME)?.value
    const csrfToken = existing && existing.length >= 32 ? existing : generateCsrfToken()

    const response = NextResponse.json(
        { csrfToken },
        { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
    )

    if (!existing || existing !== csrfToken) {
        response.cookies.set(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions())
    }

    return response
}
