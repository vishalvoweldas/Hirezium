import crypto from 'crypto'
import { NextRequest, NextResponse } from 'next/server'

export interface RateLimitRule {
    /** Namespace prefix (e.g. 'auth:login:ip') */
    namespace: string
    /** Maximum requests allowed within windowMs */
    limit: number
    /** Window duration in milliseconds */
    windowMs: number
    /** When true in production, fail closed (503) if distributed Redis is unavailable */
    failClosedInProd?: boolean
}

export interface RateLimitResult {
    allowed: boolean
    remaining: number
    limit: number
    retryAfterSeconds: number
    store: 'redis' | 'memory' | 'unavailable'
}

// Bounded in-memory fallback (dev/test, or explicit RATE_LIMIT_ALLOW_MEMORY_FALLBACK=true)
const MAX_MEMORY_ENTRIES = 10_000
const memoryStore = new Map<string, { count: number; resetAt: number }>()
let warnedMemoryFallback = false

function pruneMemoryStore(now: number) {
    if (memoryStore.size < MAX_MEMORY_ENTRIES) return
    for (const [key, entry] of memoryStore.entries()) {
        if (entry.resetAt <= now) {
            memoryStore.delete(key)
        }
    }
    if (memoryStore.size >= MAX_MEMORY_ENTRIES) {
        const excess = memoryStore.size - Math.floor(MAX_MEMORY_ENTRIES * 0.8)
        let removed = 0
        for (const key of memoryStore.keys()) {
            memoryStore.delete(key)
            removed++
            if (removed >= excess) break
        }
    }
}

function hashIdentifier(value: string): string {
    return crypto.createHash('sha256').update(value.trim().toLowerCase()).digest('hex').slice(0, 24)
}

export function getClientIp(request: NextRequest): string {
    const forwarded = request.headers.get('x-forwarded-for')
    if (forwarded) {
        const first = forwarded.split(',')[0]?.trim()
        if (first) return first.slice(0, 64)
    }
    const realIp = request.headers.get('x-real-ip')?.trim()
    if (realIp) return realIp.slice(0, 64)
    return 'unknown'
}

function isMemoryFallbackAllowedInProd(): boolean {
    return process.env.RATE_LIMIT_ALLOW_MEMORY_FALLBACK?.trim().toLowerCase() === 'true'
}

async function checkRedisLimit(key: string, rule: RateLimitRule): Promise<RateLimitResult | null> {
    const url = process.env.UPSTASH_REDIS_REST_URL?.trim()
    const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
    if (!url || !token) {
        return null
    }

    const windowSeconds = Math.max(1, Math.ceil(rule.windowMs / 1000))
    const redisKey = `hz:rl:${rule.namespace}:${key}`

    try {
        // Upstash REST /multi-exec executes commands inside a single Redis MULTI/EXEC transaction,
        // guaranteeing INCR + EXPIRE NX + TTL run atomically under concurrent requests.
        const res = await fetch(`${url.replace(/\/+$/, '')}/multi-exec`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify([
                ['INCR', redisKey],
                ['EXPIRE', redisKey, windowSeconds, 'NX'],
                ['TTL', redisKey],
            ]),
            signal: AbortSignal.timeout(2000),
            redirect: 'error',
        })

        if (!res.ok) {
            return null
        }

        const data = (await res.json()) as Array<{ result?: number }>
        const count = Number(data?.[0]?.result ?? 0)
        const ttl = Number(data?.[2]?.result ?? windowSeconds)
        const retryAfterSeconds = ttl > 0 ? ttl : windowSeconds

        return {
            allowed: count <= rule.limit,
            remaining: Math.max(0, rule.limit - count),
            limit: rule.limit,
            retryAfterSeconds,
            store: 'redis',
        }
    } catch {
        return null
    }
}

function checkMemoryLimit(key: string, rule: RateLimitRule): RateLimitResult {
    const now = Date.now()
    pruneMemoryStore(now)

    const fullKey = `${rule.namespace}:${key}`
    const existing = memoryStore.get(fullKey)
    if (!existing || existing.resetAt <= now) {
        memoryStore.set(fullKey, { count: 1, resetAt: now + rule.windowMs })
        return {
            allowed: true,
            remaining: Math.max(0, rule.limit - 1),
            limit: rule.limit,
            retryAfterSeconds: Math.ceil(rule.windowMs / 1000),
            store: 'memory',
        }
    }

    existing.count += 1
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
    return {
        allowed: existing.count <= rule.limit,
        remaining: Math.max(0, rule.limit - existing.count),
        limit: rule.limit,
        retryAfterSeconds,
        store: 'memory',
    }
}

/**
 * Checks a single rate-limit rule using distributed Upstash Redis (/multi-exec).
 * In production, fails closed (store: 'unavailable', allowed: false) when Redis
 * is unconfigured/unreachable unless RATE_LIMIT_ALLOW_MEMORY_FALLBACK=true is set.
 */
export async function checkRateLimit(
    identifier: string,
    rule: RateLimitRule
): Promise<RateLimitResult> {
    const hashed = hashIdentifier(identifier)
    const redisResult = await checkRedisLimit(hashed, rule)
    if (redisResult) return redisResult

    const isProd = process.env.NODE_ENV === 'production'
    const shouldFailClosed = isProd && rule.failClosedInProd !== false && !isMemoryFallbackAllowedInProd()

    if (shouldFailClosed) {
        return {
            allowed: false,
            remaining: 0,
            limit: rule.limit,
            retryAfterSeconds: 30,
            store: 'unavailable',
        }
    }

    if (isProd && !warnedMemoryFallback) {
        warnedMemoryFallback = true
        console.warn(
            '[Hirezium RateLimit] WARNING: Using per-instance memory fallback in production because RATE_LIMIT_ALLOW_MEMORY_FALLBACK=true.'
        )
    }

    return checkMemoryLimit(hashed, rule)
}

/**
 * Checks multiple rate-limit rules (e.g. per-IP and per-account) and returns
 * the first violated result, or the most restrictive allowed result.
 */
export async function enforceRateLimits(
    checks: Array<{ identifier: string; rule: RateLimitRule }>
): Promise<RateLimitResult> {
    let mostRestrictive: RateLimitResult | null = null
    for (const check of checks) {
        const result = await checkRateLimit(check.identifier, check.rule)
        if (!result.allowed) {
            return result
        }
        if (!mostRestrictive || result.remaining < mostRestrictive.remaining) {
            mostRestrictive = result
        }
    }
    return (
        mostRestrictive || {
            allowed: true,
            remaining: 1,
            limit: 1,
            retryAfterSeconds: 60,
            store: 'memory',
        }
    )
}

export function buildRateLimitResponse(
    result: RateLimitResult,
    message: string = 'Too many requests. Please wait a few minutes and try again.'
): NextResponse {
    if (result.store === 'unavailable') {
        return NextResponse.json(
            { error: 'Service temporarily unavailable. Please try again shortly.' },
            {
                status: 503,
                headers: {
                    'Retry-After': String(result.retryAfterSeconds),
                },
            }
        )
    }

    return NextResponse.json(
        { error: message },
        {
            status: 429,
            headers: {
                'Retry-After': String(result.retryAfterSeconds),
                'X-RateLimit-Limit': String(result.limit),
                'X-RateLimit-Remaining': String(result.remaining),
            },
        }
    )
}

/** Clears in-memory store (test utility only). */
export function _resetMemoryRateLimitStoreForTests(): void {
    memoryStore.clear()
}
