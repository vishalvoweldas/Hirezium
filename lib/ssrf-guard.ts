import dns from 'dns/promises'
import net from 'net'

const BLOCKED_HOSTNAMES = new Set([
    'localhost',
    'metadata.google.internal',
    'metadata.goog',
    'instance-data',
])

function isPrivateOrReservedIpv4(ip: string): boolean {
    const parts = ip.split('.').map((p) => Number(p))
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
        return true
    }
    const [a, b] = parts
    if (a === 0) return true                       // 0.0.0.0/8 ("this" network)
    if (a === 10) return true                      // 10.0.0.0/8 (RFC1918)
    if (a === 100 && b >= 64 && b <= 127) return true // 100.64.0.0/10 (CGNAT)
    if (a === 127) return true                     // 127.0.0.0/8 (loopback)
    if (a === 169 && b === 254) return true        // 169.254.0.0/16 (link-local / cloud metadata)
    if (a === 172 && b >= 16 && b <= 31) return true // 172.16.0.0/12 (RFC1918)
    if (a === 192 && b === 168) return true        // 192.168.0.0/16 (RFC1918)
    if (a === 192 && b === 0) return true          // 192.0.0.0/24 & 192.0.2.0/24
    if (a >= 224) return true                      // multicast / reserved / broadcast
    return false
}

function isPrivateOrReservedIpv6(ip: string): boolean {
    const lower = ip.toLowerCase().trim()
    if (lower === '::' || lower === '::1') return true
    if (lower.startsWith('fe80:') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
        return true // fe80::/10 link-local
    }
    if (lower.startsWith('fc') || lower.startsWith('fd')) {
        return true // fc00::/7 unique local address
    }
    if (lower.startsWith('ff')) {
        return true // multicast
    }
    // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:169.254.169.254)
    const v4Match = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
    if (v4Match) {
        return isPrivateOrReservedIpv4(v4Match[1])
    }
    // Hex-encoded IPv4-mapped IPv6 (e.g. ::ffff:7f00:1)
    if (lower.startsWith('::ffff:')) {
        return true
    }
    return false
}

export function isBlockedIpAddress(ip: string): boolean {
    const family = net.isIP(ip)
    if (family === 4) return isPrivateOrReservedIpv4(ip)
    if (family === 6) return isPrivateOrReservedIpv6(ip)
    return true
}

export interface SafeUrlValidationResult {
    ok: boolean
    url?: URL
    error?: string
}

/**
 * Validates a URL against SSRF risks:
 * - Strict protocol allowlist (default: https: only)
 * - Optional explicit hostname allowlist
 * - Blocks localhost, internal hostnames, private/loopback/link-local/metadata IPs
 * - Resolves DNS and rejects hosts pointing to blocked IP ranges (mitigates DNS rebinding)
 */
export async function validateOutboundUrl(
    rawUrl: string,
    options: {
        allowedProtocols?: string[]
        allowedHosts?: string[]
        skipDnsLookup?: boolean
    } = {}
): Promise<SafeUrlValidationResult> {
    let parsed: URL
    try {
        parsed = new URL(rawUrl)
    } catch {
        return { ok: false, error: 'Malformed URL.' }
    }

    const allowedProtocols = options.allowedProtocols || ['https:']
    if (!allowedProtocols.includes(parsed.protocol)) {
        return { ok: false, error: `Disallowed URL protocol: ${parsed.protocol}` }
    }

    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '')
    if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
        return { ok: false, error: 'Target hostname is not permitted.' }
    }

    if (options.allowedHosts && options.allowedHosts.length > 0) {
        const hostAllowed = options.allowedHosts.some((h) => h.toLowerCase() === host)
        if (!hostAllowed) {
            return { ok: false, error: 'Target hostname is not on the allowlist.' }
        }
    }

    // Direct IP literal check
    if (net.isIP(host) !== 0) {
        if (isBlockedIpAddress(host)) {
            return { ok: false, error: 'Target IP address is blocked.' }
        }
        return { ok: true, url: parsed }
    }

    if (!options.skipDnsLookup) {
        try {
            const addresses = await dns.lookup(host, { all: true, verbatim: true })
            if (addresses.length === 0) {
                return { ok: false, error: 'Hostname could not be resolved.' }
            }
            for (const entry of addresses) {
                if (isBlockedIpAddress(entry.address)) {
                    return { ok: false, error: 'Hostname resolved to a prohibited IP address.' }
                }
            }
        } catch {
            return { ok: false, error: 'DNS resolution failed.' }
        }
    }

    return { ok: true, url: parsed }
}

/**
 * Fetches an allowlisted external URL with SSRF guards, redirect blocking,
 * timeout, and response-size enforcement.
 */
export async function safeOutboundFetch(
    rawUrl: string,
    options: {
        allowedHosts: string[]
        timeoutMs?: number
        maxBytes?: number
    }
): Promise<{ ok: boolean; response?: Response; error?: string }> {
    const check = await validateOutboundUrl(rawUrl, {
        allowedProtocols: ['https:'],
        allowedHosts: options.allowedHosts,
    })
    if (!check.ok || !check.url) {
        return { ok: false, error: check.error }
    }

    try {
        const response = await fetch(check.url.toString(), {
            method: 'GET',
            redirect: 'error',
            signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
        })

        const contentLength = Number(response.headers.get('content-length') || 0)
        const maxBytes = options.maxBytes ?? 15 * 1024 * 1024
        if (contentLength > maxBytes) {
            return { ok: false, error: 'Upstream response exceeds maximum allowed size.' }
        }

        return { ok: true, response }
    } catch {
        return { ok: false, error: 'Outbound request failed or was redirected.' }
    }
}
