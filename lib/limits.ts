/**
 * Centralized, environment-configurable free-tier resource limits.
 * Preserves ₹0/month operating budget without disabling security controls.
 */

function parsePositiveInt(envName: string, fallback: number): number {
    const raw = process.env[envName]?.trim()
    if (!raw) return fallback
    const n = Number.parseInt(raw, 10)
    return Number.isFinite(n) && n > 0 ? n : fallback
}

export const FREE_TIER_LIMITS = {
    /** Max upload sizes (bytes) */
    maxResumeUploadBytes: () => parsePositiveInt('MAX_RESUME_UPLOAD_MB', 5) * 1024 * 1024,
    maxPlacementUploadBytes: () => parsePositiveInt('MAX_PLACEMENT_UPLOAD_MB', 5) * 1024 * 1024,
    maxStageUploadBytes: () => parsePositiveInt('MAX_STAGE_UPLOAD_MB', 10) * 1024 * 1024,

    /** Spreadsheet / bulk import caps */
    maxExternalImportRows: () => parsePositiveInt('MAX_EXTERNAL_IMPORT_ROWS', 25_000),

    /** Email delivery caps (conservative defaults for Gmail SMTP free tier) */
    maxDailyEmails: () => parsePositiveInt('MAX_DAILY_EMAILS', 400),
    maxCronBatchSize: () => parsePositiveInt('CRON_EMAIL_BATCH_LIMIT', 20),

    /** Soft warning threshold percentage (default: warn at 80% of cap) */
    warnThresholdPct: () => Math.min(99, Math.max(50, parsePositiveInt('LIMIT_WARN_THRESHOLD_PCT', 80))),

    /** Matching engine evaluation cap per request */
    maxMatchingCandidates: () => parsePositiveInt('MAX_MATCHING_CANDIDATES', 5_000),
}

export interface UsageThresholdStatus {
    resource: string
    current: number
    limit: number
    percentUsed: number
    warning: boolean
    exceeded: boolean
}

/**
 * Evaluates current consumption against a free-tier cap and emits a structured
 * warning log (no secrets or PII) once usage crosses the warning threshold.
 */
export function evaluateUsageThreshold(
    resource: string,
    current: number,
    limit: number
): UsageThresholdStatus {
    const safeLimit = Math.max(1, limit)
    const percentUsed = Math.round((current / safeLimit) * 100)
    const exceeded = current >= safeLimit
    const warning = !exceeded && percentUsed >= FREE_TIER_LIMITS.warnThresholdPct()

    if (exceeded || warning) {
        console.warn(
            JSON.stringify({
                type: 'FREE_TIER_LIMIT',
                level: exceeded ? 'EXCEEDED' : 'WARNING',
                timestamp: new Date().toISOString(),
                resource,
                current,
                limit: safeLimit,
                percentUsed,
            })
        )
    }

    return { resource, current, limit: safeLimit, percentUsed, warning, exceeded }
}
