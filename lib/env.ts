/**
 * Centralized server-side environment configuration validator.
 * Never logs or returns secret values — reports only key names and status.
 */

export interface EnvCheckItem {
    name: string
    classification: 'SECRET' | 'PUBLIC'
    requiredInProduction: boolean
    configured: boolean
    issue?: string
}

export interface EnvValidationReport {
    ok: boolean
    environment: string
    items: EnvCheckItem[]
    criticalErrors: string[]
    warnings: string[]
}

function isValidHttpUrl(value: string): boolean {
    try {
        const u = new URL(value)
        return u.protocol === 'https:' || u.protocol === 'http:'
    } catch {
        return false
    }
}

export function validateServerEnvironment(): EnvValidationReport {
    const isProd = process.env.NODE_ENV === 'production'
    const criticalErrors: string[] = []
    const warnings: string[] = []
    const items: EnvCheckItem[] = []

    const checkSecret = (name: string, requiredInProd: boolean, minLength: number = 1) => {
        const val = process.env[name]?.trim() || ''
        const configured = val.length > 0
        let issue: string | undefined

        if (!configured) {
            issue = `${name} is not configured.`
            if (isProd && requiredInProd) criticalErrors.push(issue)
            else if (requiredInProd) warnings.push(issue)
        } else if (val.length < minLength) {
            issue = `${name} is shorter than the recommended minimum of ${minLength} characters.`
            if (isProd && requiredInProd) criticalErrors.push(issue)
            else warnings.push(issue)
        }

        items.push({
            name,
            classification: 'SECRET',
            requiredInProduction: requiredInProd,
            configured,
            ...(issue ? { issue } : {}),
        })
    }

    const checkUrl = (name: string, classification: 'SECRET' | 'PUBLIC', requiredInProd: boolean) => {
        const val = process.env[name]?.trim() || ''
        const configured = val.length > 0
        let issue: string | undefined

        if (!configured) {
            issue = `${name} is not configured.`
            if (isProd && requiredInProd) criticalErrors.push(issue)
            else if (requiredInProd) warnings.push(issue)
        } else if (!isValidHttpUrl(val)) {
            issue = `${name} is not a valid HTTP(S) URL.`
            if (isProd) criticalErrors.push(issue)
            else warnings.push(issue)
        } else if (isProd && !val.startsWith('https://')) {
            issue = `${name} must use HTTPS in production.`
            warnings.push(issue)
        }

        items.push({
            name,
            classification,
            requiredInProduction: requiredInProd,
            configured,
            ...(issue ? { issue } : {}),
        })
    }

    // Core security & auth secrets
    checkSecret('DATABASE_URL', true, 16)
    checkSecret('JWT_SECRET', true, 32)
    checkSecret('CRON_SECRET', true, 32)
    checkSecret('TRACKING_SECRET', false, 32)

    // Distributed rate limiting (recommended/required for multi-instance production)
    checkUrl('UPSTASH_REDIS_REST_URL', 'SECRET', false)
    checkSecret('UPSTASH_REDIS_REST_TOKEN', false, 16)
    if (isProd && (!process.env.UPSTASH_REDIS_REST_URL?.trim() || !process.env.UPSTASH_REDIS_REST_TOKEN?.trim())) {
        warnings.push('UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN not configured; rate limiting uses per-instance memory fallback.')
    }

    // Application URL & origins
    checkUrl('NEXT_PUBLIC_APP_URL', 'PUBLIC', true)

    // Cloudinary storage
    checkSecret('CLOUDINARY_CLOUD_NAME', true, 2)
    checkSecret('CLOUDINARY_API_KEY', true, 6)
    checkSecret('CLOUDINARY_API_SECRET', true, 12)

    // SMTP email
    checkSecret('EMAIL_HOST', true, 3)
    checkSecret('EMAIL_USER', true, 3)
    checkSecret('EMAIL_PASSWORD', true, 6)

    // Safety check: ensure no NEXT_PUBLIC_ variable leaks server secret names
    for (const key of Object.keys(process.env)) {
        if (key.startsWith('NEXT_PUBLIC_') && /(SECRET|PASSWORD|PRIVATE|DATABASE_URL|API_KEY)/i.test(key)) {
            const msg = `Unsafe public environment variable detected: ${key}`
            criticalErrors.push(msg)
        }
    }

    return {
        ok: criticalErrors.length === 0,
        environment: process.env.NODE_ENV || 'development',
        items,
        criticalErrors,
        warnings,
    }
}
