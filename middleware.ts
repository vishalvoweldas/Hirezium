import { NextRequest, NextResponse } from 'next/server'
import {
    validateCsrfAndOrigin,
    handleCorsPreflight,
    buildCorsHeaders,
} from '@/lib/csrf'

/**
 * Centralized API Origin/CSRF & strict CORS middleware.
 * Machine-to-machine endpoints (/api/cron/*, /api/webhooks/*) are exempt from
 * browser CSRF and enforce their own secret/signature authentication.
 */
export function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl

    if (!pathname.startsWith('/api/')) {
        return NextResponse.next()
    }

    // Handle CORS preflight strictly against explicit origin allowlist
    if (request.method === 'OPTIONS') {
        return handleCorsPreflight(request)
    }

    // Validate Origin / Referer + double-submit CSRF token on state-changing requests
    const csrf = validateCsrfAndOrigin(request, { requireDoubleSubmit: true })
    if (!csrf.ok) {
        return NextResponse.json(
            { error: csrf.reason || 'Forbidden - Cross-origin request rejected' },
            { status: 403, headers: { Vary: 'Origin' } }
        )
    }

    const response = NextResponse.next()
    const corsHeaders = buildCorsHeaders(request)
    for (const [key, value] of Object.entries(corsHeaders)) {
        response.headers.set(key, value)
    }

    // Prevent caching of API responses by shared proxies by default
    if (!response.headers.has('Cache-Control')) {
        response.headers.set('Cache-Control', 'no-store')
    }

    return response
}

export const config = {
    matcher: ['/api/:path*'],
}
