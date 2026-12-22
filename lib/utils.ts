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

export interface ProfileChecklistItem {
    key: string
    label: string
    completed: boolean
    required: boolean
}

export function getProfileCompletionChecklist(profile: any): ProfileChecklistItem[] {
    if (!profile) {
        return [
            { key: 'basic', label: 'Personal Information (Name & Phone)', completed: false, required: true },
            { key: 'location', label: 'Address (Country, State & City)', completed: false, required: true },
            { key: 'education', label: 'Education Details', completed: false, required: true },
            { key: 'experience', label: 'Work Experience / Fresher Status', completed: false, required: true },
            { key: 'resume', label: 'Resume & Documents', completed: false, required: true },
            { key: 'languages', label: 'Languages Known', completed: false, required: false },
            { key: 'skills', label: 'Skills & Certifications', completed: false, required: false },
            { key: 'preferences', label: 'Job Preferences', completed: false, required: false },
        ]
    }

    const hasBasic = Boolean(profile.firstName?.trim() && profile.lastName?.trim() && profile.phone?.trim())
    const hasLocation = Boolean(
        profile.country?.trim() &&
        profile.state?.trim() &&
        profile.city?.trim()
    )
    const hasResume = Boolean(profile.resumeUrl?.trim())
    const hasSkills = Array.isArray(profile.skills) && profile.skills.length > 0
    const isExpSet = profile.experience !== null && profile.experience !== undefined
    const isExperienced = isExpSet && Number(profile.experience) > 0
    const hasExperience = isExpSet && (
        !isExperienced ||
        Boolean(
            profile.currentCompany?.trim() &&
            profile.currentRole?.trim() &&
            profile.currentCtc?.trim() &&
            profile.noticePeriod?.trim() &&
            Array.isArray(profile.experiences) &&
            profile.experiences.length > 0
        )
    )
    const hasLanguages = Array.isArray(profile.languages) && profile.languages.length > 0
    const hasEducation =
        Array.isArray(profile.educations) &&
        profile.educations.some(
            (e: any) =>
                Boolean(e?.qualification?.trim() && e?.degree?.trim() && (e?.graduationYear || e?.isPursuing))
        )
    const hasPreferences = Boolean(
        (Array.isArray(profile.preferredJobTitles) && profile.preferredJobTitles.length > 0) ||
        (Array.isArray(profile.preferredWorkModes) && profile.preferredWorkModes.length > 0) ||
        (Array.isArray(profile.preferredLocations) && profile.preferredLocations.length > 0) ||
        profile.expectedCtc?.trim()
    )

    return [
        { key: 'basic', label: 'Personal Information (Name & Phone)', completed: hasBasic, required: true },
        { key: 'location', label: 'Address (Country, State & City)', completed: hasLocation, required: true },
        { key: 'education', label: 'Education Details', completed: hasEducation, required: true },
        { key: 'experience', label: 'Work Experience / Fresher Status', completed: hasExperience, required: true },
        { key: 'resume', label: 'Resume & Documents', completed: hasResume, required: true },
        { key: 'languages', label: 'Languages Known', completed: hasLanguages, required: false },
        { key: 'skills', label: 'Skills & Certifications', completed: hasSkills, required: false },
        { key: 'preferences', label: 'Job Preferences', completed: hasPreferences, required: false },
    ]
}

export function calculateProfileCompletion(profile: any): number {
    if (!profile) return 0
    const checklist = getProfileCompletionChecklist(profile)
    const requiredItems = checklist.filter((i) => i.required)
    const optionalItems = checklist.filter((i) => !i.required)

    const reqDone = requiredItems.filter((i) => i.completed).length
    const optDone = optionalItems.filter((i) => i.completed).length

    const reqPct = requiredItems.length > 0 ? (reqDone / requiredItems.length) * 50 : 0
    const optPct = optionalItems.length > 0 ? (optDone / optionalItems.length) * 50 : 0

    return Math.round(reqPct + optPct)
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
