import { NextRequest, NextResponse } from 'next/server'

const DEV_ORIGINS = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
]

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/**
 * Returns the explicit list of approved application origins (no wildcards).
 * Derived from NEXT_PUBLIC_APP_URL, optional ALLOWED_ORIGINS, and dev localhost.
 */
export function getAllowedOrigins(): Set<string> {
    const allowed = new Set<string>()

    const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim()
    if (appUrl) {
        try {
            const parsed = new URL(appUrl)
            if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
                allowed.add(parsed.origin)
                // Support apex/www twin for production site (e.g. hirezium.com <-> www.hirezium.com)
                if (parsed.hostname.startsWith('www.')) {
                    allowed.add(`${parsed.protocol}//${parsed.hostname.slice(4)}${parsed.port ? `:${parsed.port}` : ''}`)
                } else if (parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
                    allowed.add(`${parsed.protocol}//www.${parsed.hostname}${parsed.port ? `:${parsed.port}` : ''}`)
                }
            }
        } catch {
            // Ignore malformed env URL
        }
    }

    const extraOrigins = process.env.ALLOWED_ORIGINS?.trim()
    if (extraOrigins) {
        for (const item of extraOrigins.split(',')) {
            const candidate = item.trim()
            if (!candidate || candidate === '*') continue
            try {
                const parsed = new URL(candidate)
                if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
                    allowed.add(parsed.origin)
                }
            } catch {
                // Ignore invalid origins
            }
        }
    }

    if (process.env.NODE_ENV !== 'production') {
        for (const dev of DEV_ORIGINS) allowed.add(dev)
    }

    return allowed
}

/**
 * Strict exact-match origin check. Rejects "null", wildcards, and substrings.
 */
export function isAllowedOrigin(origin: string | null | undefined, requestOrigin?: string): boolean {
    if (!origin || origin === 'null') return false
    let normalized: string
    try {
        normalized = new URL(origin).origin
    } catch {
        return false
    }
    if (requestOrigin && normalized === requestOrigin) return true
    return getAllowedOrigins().has(normalized)
}

/**
 * Extracts origin safely from a Referer header.
 */
export function getOriginFromReferer(referer: string | null | undefined): string | null {
    if (!referer) return null
    try {
        const parsed = new URL(referer)
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
        return parsed.origin
    } catch {
        return null
    }
}

export const CSRF_COOKIE_NAME = 'hz_csrf'
export const CSRF_HEADER_NAME = 'x-csrf-token'

/**
 * Generates a 32-byte hex CSRF token compatible with Edge and Node runtimes.
 */
export function generateCsrfToken(): string {
    const bytes = new Uint8Array(32)
    globalThis.crypto.getRandomValues(bytes)
    let hex = ''
    for (let i = 0; i < bytes.length; i++) {
        hex += bytes[i].toString(16).padStart(2, '0')
    }
    return hex
}

export function getCsrfCookieOptions() {
    return {
        httpOnly: false, // Must be readable by same-origin JS for double-submit header
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax' as const,
        maxAge: 60 * 60 * 24 * 7,
        path: '/',
    }
}

export function getAuthCookieOptions(maxAge: number = 60 * 60 * 24 * 7) {
    return {
        httpOnly: true, // NEVER readable by browser JavaScript
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax' as const,
        maxAge,
        path: '/',
    }
}

/**
 * Constant-time string comparison safe for Edge and Node runtimes (no Node Buffer required).
 */
export function safeTokenEqual(a: string, b: string): boolean {
    if (!a || !b || a.length !== b.length) return false
    let diff = 0
    for (let i = 0; i < a.length; i++) {
        diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
    }
    return diff === 0
}

/**
 * Routes exempt from browser Origin/CSRF validation because they use
 * independent machine-to-machine secret/signature authentication.
 */
export function isCsrfExemptPath(pathname: string): boolean {
    return (
        pathname.startsWith('/api/cron/') ||
        pathname.startsWith('/api/webhooks/')
    )
}

export interface CsrfCheckResult {
    ok: boolean
    reason?: string
}

/**
 * Validates Origin/Referer (and optional double-submit CSRF token) for state-changing requests.
 */
export function validateCsrfAndOrigin(
    request: NextRequest,
    options: { requireDoubleSubmit?: boolean } = {}
): CsrfCheckResult {
    if (!STATE_CHANGING_METHODS.has(request.method.toUpperCase())) {
        return { ok: true }
    }

    const pathname = request.nextUrl.pathname
    if (isCsrfExemptPath(pathname)) {
        return { ok: true }
    }

    const requestOrigin = request.nextUrl.origin
    const originHeader = request.headers.get('origin')
    const refererHeader = request.headers.get('referer')
    const hasAuthCookie = Boolean(request.cookies.get('token')?.value)
    const authHeader = request.headers.get('authorization') || ''
    const hasBearerToken = authHeader.startsWith('Bearer ') && authHeader.length > 7

    // 1. Validate Origin header when present
    if (originHeader !== null) {
        if (!isAllowedOrigin(originHeader, requestOrigin)) {
            return { ok: false, reason: 'Cross-origin request rejected (invalid Origin).' }
        }
    } else if (refererHeader !== null) {
        // 2. Fallback to Referer header when Origin is omitted
        const refOrigin = getOriginFromReferer(refererHeader)
        if (!refOrigin || !isAllowedOrigin(refOrigin, requestOrigin)) {
            return { ok: false, reason: 'Cross-origin request rejected (invalid Referer).' }
        }
    } else if (hasAuthCookie && !hasBearerToken) {
        // 3. Reject cookie-authenticated state changes with neither Origin nor Referer
        return { ok: false, reason: 'Missing Origin or Referer header on cookie-authenticated request.' }
    }

    // 4. Optional double-submit CSRF token validation (enabled when migrating to cookie-only auth)
    if (options.requireDoubleSubmit && hasAuthCookie && !hasBearerToken) {
        const csrfCookie = request.cookies.get('hz_csrf')?.value || ''
        const csrfHeader = request.headers.get('x-csrf-token') || ''
        if (!safeTokenEqual(csrfCookie, csrfHeader)) {
            return { ok: false, reason: 'Invalid or missing CSRF token.' }
        }
    }

    return { ok: true }
}

/**
 * Generates an explicit CORS headers object for an approved origin (never wildcard).
 */
export function buildCorsHeaders(request: NextRequest): Record<string, string> {
    const origin = request.headers.get('origin')
    if (!origin || !isAllowedOrigin(origin, request.nextUrl.origin)) {
        return { Vary: 'Origin' }
    }
    return {
        'Access-Control-Allow-Origin': new URL(origin).origin,
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-CSRF-Token',
        'Access-Control-Max-Age': '600',
        Vary: 'Origin',
    }
}

export function handleCorsPreflight(request: NextRequest): NextResponse {
    const origin = request.headers.get('origin')
    if (!origin || !isAllowedOrigin(origin, request.nextUrl.origin)) {
        return new NextResponse(null, { status: 403, headers: { Vary: 'Origin' } })
    }
    return new NextResponse(null, {
        status: 204,
        headers: buildCorsHeaders(request),
    })
}
