/**
 * Central Experience Normalization Utility for Hirezium.
 *
 * Converts inconsistent imported experience strings into normalized integer months
 * (or null when missing/ambiguous — NEVER assumes unknown is 0).
 */

export interface NormalizedExperience {
    raw: string | null
    months: number | null
    years: number | null
    classification: 'FRESHER' | 'EXPERIENCED' | 'UNKNOWN'
    label: string
}

export type ExperienceFilterBucket =
    | 'ALL'
    | 'FRESHER'
    | '0_6M'
    | '6_12M'
    | '1_2Y'
    | '2_3Y'
    | '3_5Y'
    | '5Y_PLUS'

export const EXPERIENCE_FILTER_BUCKETS: Array<{
    value: ExperienceFilterBucket
    label: string
    minMonths: number | null
    maxMonths: number | null
}> = [
    { value: 'ALL', label: 'All Experience', minMonths: null, maxMonths: null },
    { value: 'FRESHER', label: 'Fresher (0 months)', minMonths: 0, maxMonths: 0 },
    { value: '0_6M', label: '0–6 Months', minMonths: 0, maxMonths: 6 },
    { value: '6_12M', label: '6–12 Months', minMonths: 6, maxMonths: 12 },
    { value: '1_2Y', label: '1–2 Years (12–24m)', minMonths: 12, maxMonths: 24 },
    { value: '2_3Y', label: '2–3 Years (24–36m)', minMonths: 24, maxMonths: 36 },
    { value: '3_5Y', label: '3–5 Years (36–60m)', minMonths: 36, maxMonths: 60 },
    { value: '5Y_PLUS', label: '5+ Years (60m+)', minMonths: 60, maxMonths: null },
]

/**
 * Parses raw experience value (number of years OR free-form string like "24Months", "3.8Years", "1yr", "Fresher", "Exp").
 *
 * NOTE: Numeric input is treated as YEARS (matching existing CandidateProfile.experience & ExternalCandidate.experience float schema).
 */
export function normalizeExperienceToMonths(raw: number | string | null | undefined): NormalizedExperience {
    if (raw === null || raw === undefined) {
        return { raw: null, months: null, years: null, classification: 'UNKNOWN', label: 'Not Specified' }
    }

    if (typeof raw === 'number') {
        if (!Number.isFinite(raw) || raw < 0 || raw > 60) {
            return { raw: String(raw), months: null, years: null, classification: 'UNKNOWN', label: 'Not Specified' }
        }
        const months = Math.round(raw * 12)
        const years = Number((months / 12).toFixed(2))
        return {
            raw: String(raw),
            months,
            years,
            classification: months === 0 ? 'FRESHER' : 'EXPERIENCED',
            label: months === 0 ? 'Fresher (0m)' : `${months}m (${years} yrs)`,
        }
    }

    const original = String(raw).trim()
    if (!original) {
        return { raw: null, months: null, years: null, classification: 'UNKNOWN', label: 'Not Specified' }
    }

    const lower = original.toLowerCase().replace(/\s+/g, ' ').trim()

    // Explicit unknown / ambiguous values (never treat "Exp" without a number as 0!)
    if (/^(n\/?a|na|nil|none|unknown|not specified|exp|experienced|-+|tbd)$/i.test(lower)) {
        return { raw: original, months: null, years: null, classification: 'UNKNOWN', label: original }
    }

    // Explicit fresher
    if (/\b(fresher|freshers|no\s+exp|no\s+experience|entry\s*level|zero\s+exp)\b/i.test(lower) && !/\d/.test(lower)) {
        return { raw: original, months: 0, years: 0, classification: 'FRESHER', label: 'Fresher (0m)' }
    }

    // Combined years + months (e.g. "1 year 6 months", "2y 3m")
    const comboMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?|y)\s*(?:and|,)?\s*(\d+(?:\.\d+)?)\s*(?:months?|mos?|m)\b/i)
    if (comboMatch) {
        const months = Math.round(parseFloat(comboMatch[1]) * 12 + parseFloat(comboMatch[2]))
        if (months >= 0 && months <= 720) {
            const years = Number((months / 12).toFixed(2))
            return {
                raw: original,
                months,
                years,
                classification: months === 0 ? 'FRESHER' : 'EXPERIENCED',
                label: months === 0 ? 'Fresher (0m)' : `${months}m (${years} yrs)`,
            }
        }
    }

    // Months only (handles missing spaces like "24Months", "14months", "16 months", "6mos", "6m")
    const monthsMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:months?|mos?|mnths?|mths?)\b/i)
    if (monthsMatch) {
        const months = Math.round(parseFloat(monthsMatch[1]))
        if (months >= 0 && months <= 720) {
            const years = Number((months / 12).toFixed(2))
            return {
                raw: original,
                months,
                years,
                classification: months === 0 ? 'FRESHER' : 'EXPERIENCED',
                label: months === 0 ? 'Fresher (0m)' : `${months}m (${years} yrs)`,
            }
        }
    }

    // Years (handles missing spaces like "3.8Years", "1yr", "2 years", "2yrs", "2+")
    const yearsMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?|yr|y)?\s*\+?\b/i)
    if (yearsMatch && /\d/.test(lower)) {
        const num = parseFloat(yearsMatch[1])
        if (Number.isFinite(num) && num >= 0 && num <= 60) {
            const months = Math.round(num * 12)
            const years = Number((months / 12).toFixed(2))
            return {
                raw: original,
                months,
                years,
                classification: months === 0 ? 'FRESHER' : 'EXPERIENCED',
                label: months === 0 ? 'Fresher (0m)' : `${months}m (${years} yrs)`,
            }
        }
    }

    return { raw: original, months: null, years: null, classification: 'UNKNOWN', label: original }
}

/**
 * Inclusive boundary check against an experience filter bucket.
 * Unknown (null) experience never matches a restrictive bucket.
 */
export function matchesExperienceBucket(
    months: number | null | undefined,
    bucket: ExperienceFilterBucket
): boolean {
    if (bucket === 'ALL') return true
    if (months === null || months === undefined) return false
    const def = EXPERIENCE_FILTER_BUCKETS.find((b) => b.value === bucket)
    if (!def) return true
    if (def.minMonths !== null && months < def.minMonths) return false
    if (def.maxMonths !== null && months > def.maxMonths) return false
    return true
}

/**
 * Normalizes an arbitrary spreadsheet header key for fuzzy matching.
 */
export function normalizeSpreadsheetKey(key: string): string {
    return key.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

/**
 * Looks up a value from an imported row's rawMetadata using regex patterns.
 */
export function pickMetadataField(
    meta: Record<string, any> | null | undefined,
    patterns: RegExp[]
): string {
    if (!meta || typeof meta !== 'object') return ''
    const entries = Object.entries(meta)
    for (const pattern of patterns) {
        for (const [key, val] of entries) {
            if (pattern.test(normalizeSpreadsheetKey(key)) && val !== null && val !== undefined && String(val).trim() !== '') {
                return String(val).trim()
            }
        }
    }
    return ''
}
