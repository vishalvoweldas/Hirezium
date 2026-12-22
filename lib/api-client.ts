/**
 * Shared same-origin API client for cookie-only authentication + CSRF double-submit.
 *
 * - Sends HttpOnly session cookies automatically via `credentials: 'same-origin'`
 * - Reads non-HttpOnly `hz_csrf` cookie and attaches `X-CSRF-Token` on state-changing methods
 * - NEVER reads or stores JWTs in localStorage or sessionStorage
 */

const CSRF_COOKIE_NAME = 'hz_csrf'
const CSRF_HEADER_NAME = 'X-CSRF-Token'
const STATE_CHANGING = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function getCsrfTokenFromCookie(): string | null {
    if (typeof document === 'undefined') return null
    const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${CSRF_COOKIE_NAME}=([^;]*)`))
    return match ? decodeURIComponent(match[1]) : null
}

let pendingCsrfFetch: Promise<string | null> | null = null

export async function ensureCsrfToken(): Promise<string | null> {
    const existing = getCsrfTokenFromCookie()
    if (existing) return existing
    if (typeof window === 'undefined') return null

    if (!pendingCsrfFetch) {
        pendingCsrfFetch = fetch('/api/auth/csrf', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
        })
            .then(async (res) => {
                if (!res.ok) return null
                const data = await res.json().catch(() => null)
                return data?.csrfToken || getCsrfTokenFromCookie()
            })
            .catch(() => null)
            .finally(() => {
                pendingCsrfFetch = null
            })
    }

    return pendingCsrfFetch
}

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
    const method = (init.method || 'GET').toUpperCase()
    const headers = new Headers(init.headers || {})

    // Never send stale Authorization Bearer headers from browser storage
    if (headers.get('Authorization') === 'Bearer null' || headers.get('Authorization') === 'Bearer undefined') {
        headers.delete('Authorization')
    }

    if (STATE_CHANGING.has(method) && !headers.has(CSRF_HEADER_NAME)) {
        const csrfToken = await ensureCsrfToken()
        if (csrfToken) {
            headers.set(CSRF_HEADER_NAME, csrfToken)
        }
    }

    return fetch(input, {
        ...init,
        headers,
        credentials: init.credentials || 'same-origin',
    })
}

/**
 * Calls server-side logout to clear HttpOnly auth cookie and CSRF cookie.
 */
export async function logoutSession(options: { global?: boolean } = {}): Promise<void> {
    try {
        await apiFetch('/api/auth/logout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ global: Boolean(options.global) }),
        })
    } finally {
        if (typeof window !== 'undefined') {
            localStorage.removeItem('user')
            localStorage.removeItem('token')
        }
    }
}
