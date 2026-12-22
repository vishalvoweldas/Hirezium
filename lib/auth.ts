import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { UserRole } from '@prisma/client'
import { PASSWORD_MAX_BYTES } from './password-policy'

function getJwtSecret(): string {
    const secret = process.env.JWT_SECRET?.trim()
    if (secret && secret.length >= 16) {
        return secret
    }
    if (process.env.NODE_ENV === 'production') {
        throw new Error('JWT_SECRET environment variable must be configured with at least 16 characters in production.')
    }
    if (!secret) {
        console.warn('[Hirezium Auth] JWT_SECRET is not set; using ephemeral dev-only secret.')
        return 'dev-only-insecure-secret-do-not-use-in-prod'
    }
    return secret
}

export interface JWTPayload {
    userId: string
    email: string
    role: UserRole
    tokenVersion: number
}

/**
 * Legacy decoded payload where tokenVersion may be absent (rejected by middleware).
 */
export interface DecodedJWTPayload {
    userId: string
    email: string
    role: UserRole
    tokenVersion?: number
}

export async function hashPassword(password: string): Promise<string> {
    if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
        throw new Error(`Password exceeds bcrypt ${PASSWORD_MAX_BYTES}-byte limit.`)
    }
    return bcrypt.hash(password, 10)
}

export async function comparePassword(
    password: string,
    hashedPassword: string
): Promise<boolean> {
    return bcrypt.compare(password, hashedPassword)
}

/**
 * Issues a signed HS256 JWT. Always requires a finite integer tokenVersion so
 * every new token supports immediate server-side revocation.
 */
export function generateToken(payload: JWTPayload): string {
    if (typeof payload.tokenVersion !== 'number' || !Number.isInteger(payload.tokenVersion)) {
        throw new Error('generateToken requires an integer tokenVersion.')
    }
    return jwt.sign(
        {
            userId: payload.userId,
            email: payload.email,
            role: payload.role,
            tokenVersion: payload.tokenVersion,
        },
        getJwtSecret(),
        {
            algorithm: 'HS256',
            expiresIn: '7d',
        }
    )
}

export function verifyToken(token: string): DecodedJWTPayload | null {
    try {
        return jwt.verify(token, getJwtSecret(), {
            algorithms: ['HS256'],
        }) as DecodedJWTPayload
    } catch {
        return null
    }
}
