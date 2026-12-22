export const APPLICATION_STATUS_OPTIONS = [
    { value: 'ALL', label: 'All Statuses' },
    { value: 'NEW', label: 'Applied (New)' },
    { value: 'REVIEWED', label: 'Under Review' },
    { value: 'SHORTLISTED', label: 'Shortlisted' },
    { value: 'INTERVIEW', label: 'Interview' },
    { value: 'SELECTED', label: 'Selected' },
    { value: 'REJECTED', label: 'Rejected' },
] as const

export const EXPERIENCE_FILTER_OPTIONS = [
    { value: 'ALL', label: 'All Experience' },
    { value: '0', label: '0 Years (Fresher)' },
    { value: '0-1', label: '0–1 Years' },
    { value: '1-2', label: '1–2 Years' },
    { value: '2-3', label: '2–3 Years' },
    { value: '3-5', label: '3–5 Years' },
    { value: '5+', label: '5+ Years' },
    { value: 'UNSPECIFIED', label: 'Not Specified' },
] as const

export const CANDIDATE_TYPE_OPTIONS = [
    { value: 'ALL', label: 'All Candidates' },
    { value: 'FRESHER', label: 'Freshers' },
    { value: 'EXPERIENCED', label: 'Experienced' },
] as const

export const UNSPECIFIED_LOCATION_VALUE = '__UNSPECIFIED__'

/**
 * Returns a non-overlapping Prisma Float filter for CandidateProfile.experience.
 * Explicitly avoids classifying null/missing experience as 0 (fresher).
 */
export function buildExperienceFilter(range: string | null | undefined): Record<string, any> | null {
    if (!range) return null
    const val = range.trim().toUpperCase()
    if (!val || val === 'ALL') return null

    switch (val) {
        case '0':
            return { equals: 0 }
        case '0-1':
            return { gt: 0, lte: 1 }
        case '1-2':
            return { gt: 1, lte: 2 }
        case '2-3':
            return { gt: 2, lte: 3 }
        case '3-5':
            return { gt: 3, lte: 5 }
        case '5+':
            return { gt: 5 }
        case 'UNSPECIFIED':
            return { equals: null }
        default:
            return null
    }
}

/**
 * Returns a Prisma Float filter for Candidate Type.
 * - FRESHER: strictly experience === 0 (never null)
 * - EXPERIENCED: strictly experience > 0 (never 0 or null)
 */
export function buildCandidateTypeFilter(type: string | null | undefined): Record<string, any> | null {
    if (!type) return null
    const val = type.trim().toUpperCase()
    if (val === 'FRESHER' || val === 'FRESHERS') {
        return { equals: 0 }
    }
    if (val === 'EXPERIENCED') {
        return { gt: 0 }
    }
    return null
}

/**
 * Extracts a clean display city/location label from a candidate profile.
 */
export function extractCandidateCityLabel(profile?: {
    city?: string | null
    location?: string | null
} | null): string | null {
    if (!profile) return null
    const city = profile.city?.trim()
    if (city) return city
    const loc = profile.location?.trim()
    if (!loc) return null
    // If legacy location is "Hyderabad, Telangana, India", use the leading city token
    const firstPart = loc.split(',')[0]?.trim()
    return firstPart || loc
}

/**
 * Builds deduplicated, alphabetically sorted unique locations list from candidate profile rows.
 */
export function buildUniqueLocations(
    profiles: Array<{ city?: string | null; location?: string | null } | null | undefined>
): { locations: string[]; hasUnspecified: boolean } {
    const map = new Map<string, string>()
    let hasUnspecified = false

    for (const profile of profiles) {
        const label = extractCandidateCityLabel(profile)
        if (!label) {
            hasUnspecified = true
            continue
        }
        const key = label.toLowerCase()
        if (!map.has(key)) {
            map.set(key, label)
        }
    }

    const locations = Array.from(map.values()).sort((a, b) => a.localeCompare(b))
    return { locations, hasUnspecified }
}
