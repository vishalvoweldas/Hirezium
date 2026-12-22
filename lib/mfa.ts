import crypto from 'crypto'
import { UserRole } from '@prisma/client'

export const MFA_CHALLENGE_COOKIE = 'hz_mfa_challenge'
export const MFA_CHALLENGE_TTL_SECONDS = 5 * 60 // 5 minutes
export const MFA_MAX_CHALLENGE_ATTEMPTS = 5
export const TOTP_PERIOD_SECONDS = 30
export const TOTP_DIGITS = 6

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

/**
 * Loads the dedicated 32-byte AES-256-GCM encryption key from MFA_ENCRYPTION_KEY.
 * Accepts 64-char hex or base64 encoding 32 bytes.
 * NEVER falls back to JWT_SECRET or CRON_SECRET.
 */
function getMfaEncryptionKey(): Buffer {
    const raw = process.env.MFA_ENCRYPTION_KEY?.trim()
    if (!raw) {
        throw new Error('MFA_ENCRYPTION_KEY environment variable is required for MFA operations.')
    }
    let key: Buffer
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
        key = Buffer.from(raw, 'hex')
    } else {
        key = Buffer.from(raw, 'base64')
    }
    if (key.length !== 32) {
        throw new Error('MFA_ENCRYPTION_KEY must decode to exactly 32 bytes (64 hex chars or 32-byte base64).')
    }
    return key
}

export function isMfaEnforcementEnabledForRole(role: UserRole): boolean {
    if (role === UserRole.ADMIN) {
        return process.env.MFA_ENFORCE_ADMIN?.trim().toLowerCase() === 'true'
    }
    if (role === UserRole.RECRUITER) {
        return process.env.MFA_ENFORCE_RECRUITER?.trim().toLowerCase() === 'true'
    }
    return false
}

export function getMfaChallengeCookieOptions(maxAge: number = MFA_CHALLENGE_TTL_SECONDS) {
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax' as const,
        maxAge,
        path: '/',
    }
}

export function encryptMfaSecret(plaintextSecret: string): string {
    const key = getMfaEncryptionKey()
    const iv = crypto.randomBytes(12)
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
    const encrypted = Buffer.concat([cipher.update(plaintextSecret, 'utf8'), cipher.final()])
    const tag = cipher.getAuthTag()
    return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`
}

export function decryptMfaSecret(encoded: string): string {
    const parts = (encoded || '').split(':')
    if (parts.length !== 4 || parts[0] !== 'v1') {
        throw new Error('Invalid encrypted MFA secret format.')
    }
    const key = getMfaEncryptionKey()
    const iv = Buffer.from(parts[1], 'hex')
    const tag = Buffer.from(parts[2], 'hex')
    const data = Buffer.from(parts[3], 'hex')
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
}

export function encodeBase32(buf: Buffer): string {
    let bits = 0
    let value = 0
    let output = ''
    for (let i = 0; i < buf.length; i++) {
        value = (value << 8) | buf[i]
        bits += 8
        while (bits >= 5) {
            output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]
            bits -= 5
        }
    }
    if (bits > 0) {
        output += BASE32_ALPHABET[(value << (5 - bits)) & 31]
    }
    return output
}

export function decodeBase32(input: string): Buffer {
    const clean = (input || '').toUpperCase().replace(/[^A-Z2-7]/g, '')
    let bits = 0
    let value = 0
    const bytes: number[] = []
    for (let i = 0; i < clean.length; i++) {
        const idx = BASE32_ALPHABET.indexOf(clean[i])
        if (idx === -1) continue
        value = (value << 5) | idx
        bits += 5
        if (bits >= 8) {
            bytes.push((value >>> (bits - 8)) & 255)
            bits -= 8
        }
    }
    return Buffer.from(bytes)
}

export function generateTotpSecret(): string {
    return encodeBase32(crypto.randomBytes(20))
}

export function buildOtpauthUri(params: {
    secret: string
    accountEmail: string
    issuer?: string
}): string {
    const issuer = params.issuer || 'Hirezium'
    const label = encodeURIComponent(`${issuer}:${params.accountEmail}`)
    const query = new URLSearchParams({
        secret: params.secret,
        issuer,
        algorithm: 'SHA1',
        digits: String(TOTP_DIGITS),
        period: String(TOTP_PERIOD_SECONDS),
    })
    return `otpauth://totp/${label}?${query.toString()}`
}

/**
 * Computes RFC 6238 TOTP (HMAC-SHA1, 6 digits) for a given integer counter step.
 */
export function computeTotp(secretBase32: string, step: number): string {
    const key = decodeBase32(secretBase32)
    const counter = Buffer.alloc(8)
    counter.writeBigUInt64BE(BigInt(step), 0)
    const hmac = crypto.createHmac('sha1', key).update(counter).digest()
    const offset = hmac[hmac.length - 1] & 0x0f
    const binary =
        ((hmac[offset] & 0x7f) << 24) |
        ((hmac[offset + 1] & 0xff) << 16) |
        ((hmac[offset + 2] & 0xff) << 8) |
        (hmac[offset + 3] & 0xff)
    return String(binary % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, '0')
}

function timingSafeStringEqual(a: string, b: string): boolean {
    const ba = Buffer.from(a, 'utf8')
    const bb = Buffer.from(b, 'utf8')
    if (ba.length !== bb.length) return false
    return crypto.timingSafeEqual(ba, bb)
}

/**
 * Verifies a 6-digit TOTP code with ±1 step clock-skew tolerance and strict replay guard.
 * Returns `{ valid: true, matchedStep }` when valid and strictly newer than `lastVerifiedStep`.
 */
export function verifyTotp(
    secretBase32: string,
    code: string,
    lastVerifiedStep: number | null | undefined,
    nowMs: number = Date.now()
): { valid: boolean; matchedStep: number | null } {
    const normalized = String(code || '').replace(/\s+/g, '')
    if (!/^\d{6}$/.test(normalized)) {
        return { valid: false, matchedStep: null }
    }

    const currentStep = Math.floor(nowMs / 1000 / TOTP_PERIOD_SECONDS)
    for (const delta of [0, -1, 1]) {
        const candidateStep = currentStep + delta
        if (candidateStep < 0) continue
        if (typeof lastVerifiedStep === 'number' && candidateStep <= lastVerifiedStep) {
            continue // Strict replay prevention within/before already-consumed step
        }
        const expected = computeTotp(secretBase32, candidateStep)
        if (timingSafeStringEqual(normalized, expected)) {
            return { valid: true, matchedStep: candidateStep }
        }
    }

    return { valid: false, matchedStep: null }
}

export function generateChallengeToken(): { rawToken: string; tokenHash: string } {
    const rawToken = crypto.randomBytes(32).toString('hex')
    const tokenHash = hashToken(rawToken)
    return { rawToken, tokenHash }
}

export function hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(String(rawToken || '').trim()).digest('hex')
}

export function generateRecoveryCodes(count: number = 10): string[] {
    const codes: string[] = []
    for (let i = 0; i < count; i++) {
        const raw = crypto.randomBytes(5).toString('hex').toUpperCase() // 10 hex chars
        codes.push(`${raw.slice(0, 5)}-${raw.slice(5)}`)
    }
    return codes
}

export function normalizeRecoveryCode(code: string): string {
    return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function hashRecoveryCode(code: string): string {
    return crypto.createHash('sha256').update(normalizeRecoveryCode(code)).digest('hex')
}
