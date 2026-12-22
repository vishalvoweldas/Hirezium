import { z } from 'zod'

export const PASSWORD_MIN_LENGTH = 15
export const PASSWORD_MAX_BYTES = 72 // bcryptjs silently truncates input beyond 72 UTF-8 bytes

/**
 * Curated list of commonly used / compromised passwords and obvious brand defaults.
 * All entries are compared case-insensitively after trimming.
 */
const COMMON_PASSWORDS = new Set([
    'password123',
    'password1234',
    'password12345',
    '1234567890',
    '12345678901',
    '123456789012',
    'qwertyuiop',
    'qwerty1234',
    'qwerty12345',
    'letmein123',
    'welcome123',
    'admin12345',
    'administrator',
    'iloveyou123',
    'changeme123',
    'trustno123',
    'sunshine123',
    'princess123',
    'football123',
    'abc1234567',
    'abcdefghij',
    '0000000000',
    '1111111111',
    'passw0rd123',
    'p@ssw0rd123',
    'hirezium123',
    'hirezium2025',
    'hirezium2026',
])

export interface PasswordValidationResult {
    valid: boolean
    error?: string
}

/**
 * Validates a NEW password against the Hirezium NIST SP 800-63B-4 aligned passphrase policy:
 * - Minimum 15 characters for password-only accounts (no arbitrary character-class composition rule)
 * - Maximum 72 UTF-8 bytes (prevents bcryptjs silent truncation)
 * - Rejects repeated single-character strings and common/compromised passwords
 *
 * NOTE: Never apply this validator to login flows so existing user accounts continue to work.
 */
export function validatePasswordPolicy(password: string): PasswordValidationResult {
    if (typeof password !== 'string' || password.length < PASSWORD_MIN_LENGTH) {
        return {
            valid: false,
            error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`,
        }
    }

    if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
        return {
            valid: false,
            error: `Password must not exceed ${PASSWORD_MAX_BYTES} bytes (use a slightly shorter passphrase).`,
        }
    }

    // Reject single repeated character (e.g. "aaaaaaaaaa")
    if (/^(.)\1+$/.test(password)) {
        return {
            valid: false,
            error: 'Password is too predictable. Please choose a stronger passphrase.',
        }
    }

    // Reject common/compromised passwords
    const normalized = password.trim().toLowerCase()
    if (COMMON_PASSWORDS.has(normalized)) {
        return {
            valid: false,
            error: 'This password is too common. Please choose a more unique passphrase.',
        }
    }

    return { valid: true }
}

/**
 * Reusable Zod schema for new passwords across signup, invite registration, reset, and change flows.
 */
export const newPasswordSchema = z
    .string()
    .superRefine((val, ctx) => {
        const result = validatePasswordPolicy(val)
        if (!result.valid) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: result.error || 'Password does not meet security requirements.',
            })
        }
    })
