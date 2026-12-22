/**
 * Central Job Lifecycle & Application Deadline Helper.
 * Ensures a single source of truth across APIs, listings, applications, and Manage Jobs dashboards.
 */

export type EffectiveJobStatus = 'ACTIVE' | 'CLOSED' | 'CLOSED_DEADLINE' | 'ARCHIVED'

/**
 * Parses a deadline string from `<input type="date">` ("YYYY-MM-DD") as END OF DAY
 * (23:59:59.999 UTC) so applications stay open through the selected deadline date
 * and automatically close immediately after it.
 */
export function parseJobDeadlineEndOfDay(raw: string | null | undefined): Date | null {
    if (!raw || !raw.trim()) return null
    const trimmed = raw.trim()
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        const d = new Date(`${trimmed}T23:59:59.999Z`)
        return Number.isNaN(d.getTime()) ? null : d
    }
    const d = new Date(trimmed)
    return Number.isNaN(d.getTime()) ? null : d
}

export function isJobDeadlinePassed(deadline: Date | string | null | undefined, now = new Date()): boolean {
    if (!deadline) return false
    const d = deadline instanceof Date ? deadline : new Date(deadline)
    if (Number.isNaN(d.getTime())) return false
    return d.getTime() < now.getTime()
}

export function getEffectiveJobStatus(
    job: { isActive: boolean; deadline?: Date | string | null; archivedAt?: Date | string | null },
    now = new Date()
): EffectiveJobStatus {
    if (job.archivedAt) return 'ARCHIVED'
    if (!job.isActive) return 'CLOSED'
    if (isJobDeadlinePassed(job.deadline, now)) return 'CLOSED_DEADLINE'
    return 'ACTIVE'
}

export function isJobAcceptingApplications(
    job: { isActive: boolean; deadline?: Date | string | null; archivedAt?: Date | string | null },
    now = new Date()
): boolean {
    return getEffectiveJobStatus(job, now) === 'ACTIVE'
}
