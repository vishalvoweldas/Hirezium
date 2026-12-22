'use client'

import { useEffect } from 'react'
import { ensureCsrfToken, getCsrfTokenFromCookie } from '@/lib/api-client'

const STATE_CHANGING = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

declare global {
    interface Window {
        __hzFetchPatched?: boolean
    }
}

/**
 * Installs a single same-origin fetch interceptor that:
 * 1. Attaches `X-CSRF-Token` from the `hz_csrf` cookie on state-changing `/api/*` requests.
 * 2. Ensures `credentials: 'same-origin'` so HttpOnly auth cookies are always sent.
 * 3. Strips legacy `Bearer null`/`Bearer undefined` headers.
 * 4. Removes any stale legacy JWT previously stored in `localStorage`.
 */
export function SessionAuthProvider({ children }: { children: React.ReactNode }) {
    useEffect(() => {
        if (typeof window === 'undefined') return

        // Clean up any legacy JWT stored in browser storage from pre-Stage-5 versions
        try {
            window.localStorage.removeItem('token')
            window.sessionStorage.removeItem('token')
        } catch {
            // Ignore storage access errors (private browsing)
        }

        if (window.__hzFetchPatched) return
        window.__hzFetchPatched = true

        const originalFetch = window.fetch.bind(window)

        window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
            const urlStr =
                typeof input === 'string'
                    ? input
                    : input instanceof URL
                        ? input.toString()
                        : input.url

            let isSameOriginApi = false
            try {
                if (urlStr.startsWith('/api/')) {
                    isSameOriginApi = true
                } else {
                    const parsed = new URL(urlStr, window.location.origin)
                    isSameOriginApi =
                        parsed.origin === window.location.origin &&
                        parsed.pathname.startsWith('/api/')
                }
            } catch {
                isSameOriginApi = false
            }

            if (!isSameOriginApi) {
                return originalFetch(input, init)
            }

            const method = (
                init?.method ||
                (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET')
            ).toUpperCase()

            const headers = new Headers(
                init?.headers ||
                (typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined)
            )

            // Never leak placeholder Bearer headers
            const authHeader = headers.get('Authorization')
            if (authHeader && (authHeader === 'Bearer null' || authHeader === 'Bearer undefined' || authHeader === 'Bearer ')) {
                headers.delete('Authorization')
            }

            if (STATE_CHANGING.has(method) && !headers.has('X-CSRF-Token')) {
                const token = getCsrfTokenFromCookie() || (await ensureCsrfToken())
                if (token) {
                    headers.set('X-CSRF-Token', token)
                }
            }

            return originalFetch(input, {
                ...init,
                headers,
                credentials: init?.credentials || 'same-origin',
            })
        }

        // Warm the CSRF cookie early without blocking initial render
        void ensureCsrfToken()
    }, [])

    return <>{children}</>
}
