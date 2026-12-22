import crypto from 'crypto'

const DEV_FALLBACK_SECRET = 'hirezium-tracking-dev-only-secret'

function getTrackingSecret(): string {
    const secret = process.env.TRACKING_SECRET?.trim() || process.env.JWT_SECRET?.trim()
    if (secret) return secret
    if (process.env.NODE_ENV === 'production') {
        throw new Error('TRACKING_SECRET or JWT_SECRET must be configured in production.')
    }
    return DEV_FALLBACK_SECRET
}

export type TrackingPurpose = 'APPLY' | 'LINK' | 'OPEN' | 'ATTR'

export interface TrackingPayload {
    c: string // campaignId
    j?: string // jobId
    r: string // opaque recipient key (SHA-256 prefix; no raw email/PII)
    t: TrackingPurpose
    u?: string // relative Hirezium destination path
    s?: string // attribution source (e.g. 'email_campaign')
    ctaId?: string // optional CTA button identifier for per-button click analytics
    ctaLabel?: string // optional CTA button display text
    iat?: number // issued-at unix seconds
    exp?: number // expiration unix seconds
}

const DEFAULT_TTL_SECONDS: Record<TrackingPurpose, number> = {
    APPLY: 60 * 60 * 24 * 30, // 30 days
    LINK: 60 * 60 * 24 * 30,  // 30 days
    OPEN: 60 * 60 * 24 * 60,  // 60 days
    ATTR: 60 * 60 * 24 * 14,  // 14 days
}

export function signTrackingToken(
    payload: Omit<TrackingPayload, 'iat' | 'exp'> & { iat?: number; exp?: number },
    ttlSeconds?: number
): string {
    const secret = getTrackingSecret()
    const now = Math.floor(Date.now() / 1000)
    const finalPayload: TrackingPayload = {
        ...payload,
        iat: payload.iat ?? now,
        exp: payload.exp ?? now + (ttlSeconds ?? DEFAULT_TTL_SECONDS[payload.t] ?? 60 * 60 * 24 * 14),
    }

    const encoded = Buffer.from(JSON.stringify(finalPayload), 'utf8').toString('base64url')
    const sig = crypto
        .createHmac('sha256', secret)
        .update(encoded)
        .digest('base64url')
    return `${encoded}.${sig}`
}

export function verifyTrackingToken(
    token: string,
    options: { expectedPurposes?: TrackingPurpose[] } = {}
): TrackingPayload | null {
    try {
        if (!token || typeof token !== 'string') return null
        const secret = getTrackingSecret()
        const parts = token.split('.')
        if (parts.length !== 2) return null
        const [encoded, sig] = parts
        if (!encoded || !sig) return null

        const expected = crypto
            .createHmac('sha256', secret)
            .update(encoded)
            .digest('base64url')

        const a = Buffer.from(sig)
        const b = Buffer.from(expected)
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null

        const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'))
        if (!parsed || typeof parsed !== 'object') return null
        if (!parsed.c || typeof parsed.c !== 'string') return null
        if (!parsed.r || typeof parsed.r !== 'string') return null
        if (!parsed.t || !['APPLY', 'LINK', 'OPEN', 'ATTR'].includes(parsed.t)) return null

        // Enforce expiration if present
        const now = Math.floor(Date.now() / 1000)
        if (typeof parsed.exp === 'number' && parsed.exp <= now) {
            return null
        }

        // Enforce expected token purpose to prevent cross-purpose token confusion
        if (
            options.expectedPurposes &&
            options.expectedPurposes.length > 0 &&
            !options.expectedPurposes.includes(parsed.t as TrackingPurpose)
        ) {
            return null
        }

        return parsed as TrackingPayload
    } catch {
        return null
    }
}

/**
 * Ensures redirect targets are strictly internal relative paths on Hirezium (prevents open redirects).
 */
export function sanitizeInternalPath(path: string | undefined | null, fallback = '/jobs'): string {
    if (!path) return fallback
    const trimmed = path.trim()
    if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('://')) {
        return trimmed
    }
    return fallback
}

export function createRecipientKey(email: string): string {
    return crypto
        .createHash('sha256')
        .update(email.trim().toLowerCase())
        .digest('hex')
        .slice(0, 16)
}
