'use client'

import Link from 'next/link'
import { MapPin, Briefcase, Clock, Bookmark, BookmarkCheck, Building2, IndianRupee } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export interface JobCardData {
    id: string
    title: string
    description: string
    location: string
    jobType: string
    experience: string
    workMode: string
    salary?: string | null
    skills?: string[]
    createdAt?: string
    recruiter?: {
        recruiterProfile?: {
            companyName?: string | null
        } | null
    } | null
}

function stripMarkdown(md: string): string {
    return md
        .replace(/!\[.*?\]\(.*?\)/g, '')
        .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1')
        .replace(/[#*_`~>-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
}

function formatJobType(type: string): string {
    const map: Record<string, string> = {
        FULL_TIME: 'Full-Time',
        PART_TIME: 'Part-Time',
        CONTRACT: 'Contract',
        INTERNSHIP: 'Internship',
    }
    return map[type] || type
}

function formatWorkMode(mode: string): string {
    const map: Record<string, string> = {
        ON_SITE: 'On-Site',
        REMOTE: 'Remote',
        HYBRID: 'Hybrid',
    }
    return map[mode] || mode
}

export function JobCard({
    job,
    isSaved = false,
    onToggleSave,
    backContext,
}: {
    job: JobCardData
    isSaved?: boolean
    onToggleSave?: (jobId: string) => void
    backContext?: string
}) {
    const companyName = job.recruiter?.recruiterProfile?.companyName || 'Hirezium Partner'
    const previewText = stripMarkdown(job.description || '').slice(0, 140)
    const detailHref = backContext
        ? `/jobs/${job.id}?from=${encodeURIComponent(backContext)}`
        : `/jobs/${job.id}`

    return (
        <div className="hz-interactive-card bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-sm hover:border-[#0B3048]/30 flex flex-col justify-between gap-4 min-w-0">
            <div className="space-y-3 min-w-0">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                        <Link
                            href={detailHref}
                            className="text-base sm:text-lg font-bold text-[#061D29] hover:text-[#0B3048] line-clamp-2 break-words"
                        >
                            {job.title}
                        </Link>
                        <div className="flex items-center gap-1.5 text-sm text-slate-600 mt-1">
                            <Building2 className="w-4 h-4 shrink-0 text-[#0B3048]" />
                            <span className="truncate font-medium">{companyName}</span>
                        </div>
                    </div>
                    {onToggleSave && (
                        <button
                            type="button"
                            onClick={() => onToggleSave(job.id)}
                            aria-label={isSaved ? 'Remove from saved jobs' : 'Save job'}
                            className={`inline-flex items-center justify-center w-11 h-11 rounded-lg border transition-all duration-150 active:scale-95 shrink-0 ${
                                isSaved
                                    ? 'bg-[#B9F12F]/25 border-[#B9F12F] text-[#061D29]'
                                    : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                            }`}
                        >
                            {isSaved ? <BookmarkCheck className="w-5 h-5" /> : <Bookmark className="w-5 h-5" />}
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-md">
                        <MapPin className="w-3.5 h-3.5 shrink-0 text-[#0B3048]" />
                        <span className="truncate max-w-[140px]">{job.location}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-md">
                        <Briefcase className="w-3.5 h-3.5 shrink-0 text-[#0B3048]" />
                        {formatJobType(job.jobType)}
                    </span>
                    <span className="inline-flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-md">
                        <Clock className="w-3.5 h-3.5 shrink-0 text-[#0B3048]" />
                        {job.experience}
                    </span>
                    <Badge variant="outline" className="border-[#0B3048]/25 text-[#0B3048] bg-[#0B3048]/5">
                        {formatWorkMode(job.workMode)}
                    </Badge>
                    {job.salary && (
                        <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-md font-medium">
                            <IndianRupee className="w-3 h-3 shrink-0" />
                            {job.salary}
                        </span>
                    )}
                </div>

                {previewText && (
                    <p className="text-sm text-slate-600 line-clamp-2 break-words">
                        {previewText}...
                    </p>
                )}

                {Array.isArray(job.skills) && job.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                        {job.skills.slice(0, 4).map((skill) => (
                            <span
                                key={skill}
                                className="text-xs px-2 py-0.5 rounded bg-[#FAF9F6] border border-slate-200 text-slate-700"
                            >
                                {skill}
                            </span>
                        ))}
                        {job.skills.length > 4 && (
                            <span className="text-xs px-2 py-0.5 text-slate-500">
                                +{job.skills.length - 4} more
                            </span>
                        )}
                    </div>
                )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
                <Link href={detailHref} className="w-full">
                    <Button className="w-full min-h-[44px] bg-[#0B3048] hover:bg-[#061D29] text-[#FAF9F6] font-semibold">
                        View & Apply
                    </Button>
                </Link>
            </div>
        </div>
    )
}
