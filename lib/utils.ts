import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import { format, formatDistanceToNow } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}

export function formatDate(date: Date | string): string {
    return format(new Date(date), 'MMM dd, yyyy')
}

export function formatDateTime(date: Date | string): string {
    return format(new Date(date), 'MMM dd, yyyy HH:mm')
}

export function formatRelativeTime(date: Date | string): string {
    return formatDistanceToNow(new Date(date), { addSuffix: true })
}

export function getStatusColor(status: string): string {
    const colors: Record<string, string> = {
        NEW: 'bg-[#B9F12F]/25 text-[#0B3048] border-[#B9F12F] font-semibold',
        REVIEWED: 'bg-[#0B3048]/10 text-[#0B3048] border-[#0B3048]/20 font-medium',
        SHORTLISTED: 'bg-[#0B3048] text-[#F2F0E9] border-[#0B3048] font-medium shadow-xs',
        INTERVIEW: 'bg-amber-100 text-amber-900 border-amber-300 font-medium',
        STAGE_1: 'bg-indigo-100 text-indigo-900 border-indigo-200 font-medium',
        STAGE_2: 'bg-indigo-100 text-indigo-900 border-indigo-200 font-medium',
        STAGE_3: 'bg-indigo-100 text-indigo-900 border-indigo-200 font-medium',
        STAGE_4: 'bg-indigo-100 text-indigo-900 border-indigo-200 font-medium',
        STAGE_5: 'bg-indigo-100 text-indigo-900 border-indigo-200 font-medium',
        SELECTED: 'bg-emerald-100 text-emerald-900 border-emerald-300 font-semibold',
        REJECTED: 'bg-rose-100 text-rose-800 border-rose-200 font-medium',
        PENDING: 'bg-amber-50 text-amber-800 border-amber-200 font-medium',
        APPROVED: 'bg-emerald-50 text-emerald-800 border-emerald-200 font-medium',
    }
    return colors[status] || 'bg-gray-100 text-gray-800 border-gray-200'
}

export function getStageLabel(status: string): string {
    switch (status) {
        case 'NEW':
            return 'Applied'
        case 'REVIEWED':
            return 'Under Review'
        case 'SHORTLISTED':
            return 'Shortlisted'
        case 'INTERVIEW':
        case 'STAGE_1':
        case 'STAGE_2':
        case 'STAGE_3':
        case 'STAGE_4':
        case 'STAGE_5':
            return 'Interview'
        case 'SELECTED':
            return 'Selected'
        case 'REJECTED':
            return 'Rejected'
        default:
            return status
    }
}

export function calculateProfileCompletion(profile: any): number {
    if (!profile) return 0

    const requiredFields = [
        'firstName',
        'lastName',
        'phone',
        'resumeUrl'
    ]

    const optionalFields = [
        'location',
        'experience',
        'skills',
        'bio',
        'currentRole'
    ]

    // Check required fields (must all be filled)
    const requiredFilled = requiredFields.filter(field => {
        const value = profile[field]
        if (Array.isArray(value)) return value.length > 0
        return value !== null && value !== undefined && value !== '' && value !== 0
    })

    // Check optional fields
    const optionalFilled = optionalFields.filter(field => {
        const value = profile[field]
        if (Array.isArray(value)) return value.length > 0
        if (field === 'experience') return value !== null && value !== undefined
        return value !== null && value !== undefined && value !== ''
    })

    // Required fields are worth 60%, optional fields are worth 40%
    const requiredPercentage = (requiredFilled.length / requiredFields.length) * 60
    const optionalPercentage = (optionalFilled.length / optionalFields.length) * 40

    return Math.round(requiredPercentage + optionalPercentage)
}

/**
 * Converts any resume URL to the universal authenticated viewer route.
 * This is primarily used for preview links and Excel export link generation.
 */
export const getPreviewResumeUrl = (url: string | null | undefined): string | undefined => {
    if (!url) return undefined
    return `/api/resume/view?url=${encodeURIComponent(url)}`
}

/**
 * Generates a stable universal preview URL for resumes.
 */
export function getResumePreviewUrl(url: string | null | undefined): string | null {
    if (!url) return null
    return `/api/resume/view?url=${encodeURIComponent(url)}`
}
