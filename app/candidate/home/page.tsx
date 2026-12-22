'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog'
import {
    Search,
    MapPin,
    Briefcase,
    FileText,
    Bookmark,
    CheckCircle2,
    AlertTriangle,
    Calendar,
    Clock,
    Video,
    ArrowRight,
    User,
    GraduationCap,
    Languages,
    Award,
    Sliders,
    ExternalLink,
    Building2,
} from 'lucide-react'
import { JobCard } from '@/components/shared/JobCard'
import { JobCardSkeletonGrid } from '@/components/shared/LoadingSkeletons'
import { ApplicationStatusBadge } from '@/components/shared/ApplicationStatusBadge'
import CandidateExternalLinkCard from '@/components/shared/CandidateExternalLinkCard'
import {
    getProfileCompletionChecklist,
    calculateProfileCompletion,
    type ProfileChecklistItem,
} from '@/lib/utils'

const CHECKLIST_META: Record<
    string,
    { sectionId: string; icon: any; action: string; description: string }
> = {
    basic: {
        sectionId: 'section-personal',
        icon: User,
        action: 'Complete Personal Info',
        description: 'Name, phone number & summary',
    },
    location: {
        sectionId: 'section-address',
        icon: MapPin,
        action: 'Add Address',
        description: 'Country, state & city',
    },
    education: {
        sectionId: 'section-education',
        icon: GraduationCap,
        action: 'Add Education',
        description: 'Qualification, degree & year',
    },
    experience: {
        sectionId: 'section-experience',
        icon: Briefcase,
        action: 'Update Experience',
        description: 'Fresher status or work history',
    },
    resume: {
        sectionId: 'section-resume',
        icon: FileText,
        action: 'Upload Resume',
        description: 'PDF / DOCX resume for applications',
    },
    languages: {
        sectionId: 'section-languages',
        icon: Languages,
        action: 'Add Languages',
        description: 'Spoken, reading & writing',
    },
    skills: {
        sectionId: 'section-skills',
        icon: Award,
        action: 'Add Skills',
        description: 'Technical, soft skills & certs',
    },
    preferences: {
        sectionId: 'section-preferences',
        icon: Sliders,
        action: 'Set Preferences',
        description: 'Roles, locations & work mode',
    },
}

function isValidMeetingUrl(raw: string | null | undefined): boolean {
    if (!raw) return false
    const trimmed = raw.trim()
    if (!/^https?:\/\//i.test(trimmed)) return false
    try {
        const u = new URL(trimmed)
        return u.protocol === 'http:' || u.protocol === 'https:'
    } catch {
        return false
    }
}

function detectPlatform(url: string | null | undefined): string | null {
    if (!url) return null
    const l = url.toLowerCase()
    if (l.includes('meet.google.com')) return 'Google Meet'
    if (l.includes('zoom.us')) return 'Zoom'
    if (l.includes('teams.microsoft.com') || l.includes('teams.live.com')) return 'Microsoft Teams'
    return null
}

function getInterviewDisplayStatus(iv: any): { label: string; badgeClass: string; isUpcoming: boolean } {
    if (iv.status === 'CANCELLED') {
        return { label: 'Cancelled', badgeClass: 'bg-rose-100 text-rose-800 border-rose-200', isUpcoming: false }
    }
    if (iv.status === 'COMPLETED') {
        return { label: 'Completed', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200', isUpcoming: false }
    }
    const baseDate = new Date(iv.interviewDate)
    // End of scheduled day fallback if time parsing isn't exact
    const dateEnd = new Date(baseDate)
    dateEnd.setHours(23, 59, 59, 999)
    const now = new Date()
    if (dateEnd.getTime() < now.getTime()) {
        return {
            label: iv.status === 'RESCHEDULED' ? 'Rescheduled (Past)' : 'Past',
            badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
            isUpcoming: false,
        }
    }
    if (iv.status === 'RESCHEDULED') {
        return { label: 'Rescheduled', badgeClass: 'bg-blue-100 text-blue-900 border-blue-200', isUpcoming: true }
    }
    const msAway = baseDate.getTime() - now.getTime()
    if (msAway >= -1000 * 60 * 60 * 2 && msAway <= 1000 * 60 * 60 * 2) {
        return { label: 'Starting Soon', badgeClass: 'bg-amber-100 text-amber-900 border-amber-200', isUpcoming: true }
    }
    return { label: 'Upcoming', badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-200', isUpcoming: true }
}

export default function CandidateHomePage() {
    const router = useRouter()
    const [user, setUser] = useState<any>(null)
    const [applications, setApplications] = useState<any[]>([])
    const [savedJobsCount, setSavedJobsCount] = useState(0)
    const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set())
    const [allInterviews, setAllInterviews] = useState<any[]>([])
    const [selectedInterview, setSelectedInterview] = useState<any | null>(null)
    const [recommendedJobs, setRecommendedJobs] = useState<any[]>([])
    const [loadingJobs, setLoadingJobs] = useState(true)
    const [searchKeyword, setSearchKeyword] = useState('')
    const [searchLocation, setSearchLocation] = useState('')

    useEffect(() => {
        fetchDashboardData()
    }, [])

    const fetchDashboardData = async () => {
        try {
            const [meRes, appsRes, savedRes, jobsRes, ivRes] = await Promise.all([
                fetch('/api/auth/me', { }),
                fetch('/api/applications', { }),
                fetch('/api/saved-jobs', { }),
                fetch('/api/jobs?limit=6'),
                fetch('/api/interviews', { }),
            ])

            if (meRes.ok) {
                const meData = await meRes.json()
                setUser(meData.user)
            }
            if (appsRes.ok) {
                const appsData = await appsRes.json()
                setApplications(appsData.applications || [])
            }
            if (savedRes.ok) {
                const savedData = await savedRes.json()
                const list = savedData.savedJobs || []
                setSavedJobsCount(list.length)
                setSavedJobIds(new Set(list.map((s: any) => s.jobId)))
            }
            if (jobsRes.ok) {
                const jobsData = await jobsRes.json()
                setRecommendedJobs(jobsData.jobs || [])
            }
            if (ivRes.ok) {
                const ivData = await ivRes.json()
                setAllInterviews(ivData.interviews || [])
            }
        } catch (err) {
            console.error('Failed to load candidate dashboard:', err)
        } finally {
            setLoadingJobs(false)
        }
    }

    const upcomingInterviews = useMemo(
        () =>
            allInterviews
                .filter((iv) => getInterviewDisplayStatus(iv).isUpcoming)
                .sort((a, b) => new Date(a.interviewDate).getTime() - new Date(b.interviewDate).getTime()),
        [allInterviews]
    )

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault()
        const params = new URLSearchParams()
        if (searchKeyword.trim()) params.set('keyword', searchKeyword.trim())
        if (searchLocation.trim()) params.set('location', searchLocation.trim())
        router.push(`/candidate/jobs?${params.toString()}`)
    }

    const toggleSaveJob = async (jobId: string) => {
        const isSaved = savedJobIds.has(jobId)
        const res = await fetch('/api/saved-jobs', {
            method: isSaved ? 'DELETE' : 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ jobId }),
        })
        if (res.ok) {
            const next = new Set(savedJobIds)
            if (isSaved) next.delete(jobId)
            else next.add(jobId)
            setSavedJobIds(next)
            setSavedJobsCount(next.size)
        }
    }

    const firstName = user?.profile?.firstName || user?.email?.split('@')[0] || 'there'
    const checklist: ProfileChecklistItem[] = useMemo(
        () => getProfileCompletionChecklist(user?.profile),
        [user?.profile]
    )
    const completedCount = checklist.filter((i) => i.completed).length
    const completionPct = useMemo(
        () => calculateProfileCompletion(user?.profile),
        [user?.profile]
    )
    const activeAppsCount = applications.filter((a) => a.status !== 'REJECTED').length

    // Circular progress ring math
    const ringRadius = 26
    const ringCircumference = 2 * Math.PI * ringRadius
    const ringOffset = ringCircumference - (completionPct / 100) * ringCircumference

    return (
        <div className="py-5 sm:py-8">
            <div className="container mx-auto px-4 max-w-7xl space-y-6">
                {/* Greeting + Search Hero */}
                <section className="bg-gradient-to-br from-[#061D29] to-[#0B3048] text-[#FAF9F6] rounded-2xl p-5 sm:p-8 shadow-sm transition-shadow hover:shadow-md">
                    <div className="max-w-3xl space-y-4">
                        <h1 className="text-2xl sm:text-3xl font-heading font-bold leading-tight">
                            Welcome back, {firstName}
                        </h1>
                        <p className="text-sm sm:text-base text-[#FAF9F6]/80">
                            Search active openings, track your applications, and keep your profile ready for recruiters.
                        </p>
                        <form onSubmit={handleSearch} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1">
                            <div className="sm:col-span-5 relative">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <Input
                                    value={searchKeyword}
                                    onChange={(e) => setSearchKeyword(e.target.value)}
                                    placeholder="Job title or skill..."
                                    className="pl-9 bg-white text-[#061D29] min-h-[44px] text-base border-0"
                                />
                            </div>
                            <div className="sm:col-span-4 relative">
                                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <Input
                                    value={searchLocation}
                                    onChange={(e) => setSearchLocation(e.target.value)}
                                    placeholder="City or Remote"
                                    className="pl-9 bg-white text-[#061D29] min-h-[44px] text-base border-0"
                                />
                            </div>
                            <Button
                                type="submit"
                                className="sm:col-span-3 min-h-[44px] bg-[#B9F12F] hover:bg-[#a6dc24] text-[#061D29] font-bold"
                            >
                                Find Jobs
                            </Button>
                        </form>
                    </div>
                </section>

                {/* Email Verification / Verified External Profile Link Prompt */}
                <CandidateExternalLinkCard />

                {/* Key Metrics */}
                <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Link href="/candidate/applied" className="block">
                        <Card className="hz-interactive-card border-slate-200 hover:border-[#0B3048]/40">
                            <CardContent className="p-5 flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-600">Active Applications</p>
                                    <p className="text-2xl font-bold text-[#061D29] mt-1">{activeAppsCount}</p>
                                </div>
                                <div className="w-11 h-11 rounded-xl bg-[#0B3048]/10 text-[#0B3048] flex items-center justify-center">
                                    <FileText className="w-5 h-5" />
                                </div>
                            </CardContent>
                        </Card>
                    </Link>
                    <Link href="/candidate/saved" className="block">
                        <Card className="hz-interactive-card border-slate-200 hover:border-[#0B3048]/40">
                            <CardContent className="p-5 flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-600">Saved Jobs</p>
                                    <p className="text-2xl font-bold text-[#061D29] mt-1">{savedJobsCount}</p>
                                </div>
                                <div className="w-11 h-11 rounded-xl bg-[#B9F12F]/25 text-[#061D29] flex items-center justify-center">
                                    <Bookmark className="w-5 h-5" />
                                </div>
                            </CardContent>
                        </Card>
                    </Link>
                    <Link href="/candidate/profile" className="block">
                        <Card className="hz-interactive-card border-slate-200 hover:border-[#0B3048]/40">
                            <CardContent className="p-5 flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-600">Profile Readiness</p>
                                    <p className="text-2xl font-bold text-[#061D29] mt-1">
                                        {completionPct}% <span className="text-sm font-medium text-slate-500">({completedCount}/{checklist.length})</span>
                                    </p>
                                </div>
                                <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                                    <Briefcase className="w-5 h-5" />
                                </div>
                            </CardContent>
                        </Card>
                    </Link>
                </section>

                {/* Profile Readiness + Upcoming Interviews */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Polished Profile Readiness Card */}
                    <Card className="lg:col-span-7 border-slate-200 shadow-sm overflow-hidden">
                        <CardHeader className="bg-gradient-to-r from-[#061D29] to-[#0B3048] text-[#FAF9F6] pb-4">
                            <div className="flex items-center justify-between gap-4">
                                <div className="flex items-center gap-4 min-w-0">
                                    <div className="relative w-16 h-16 shrink-0">
                                        <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                                            <circle cx="32" cy="32" r={ringRadius} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="6" />
                                            <circle
                                                cx="32"
                                                cy="32"
                                                r={ringRadius}
                                                fill="none"
                                                stroke="#B9F12F"
                                                strokeWidth="6"
                                                strokeLinecap="round"
                                                strokeDasharray={ringCircumference}
                                                strokeDashoffset={ringOffset}
                                                className="transition-all duration-500"
                                            />
                                        </svg>
                                        <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-white">
                                            {completionPct}%
                                        </span>
                                    </div>
                                    <div className="min-w-0">
                                        <CardTitle className="text-lg font-bold text-white">Profile Readiness</CardTitle>
                                        <p className="text-xs text-[#FAF9F6]/80 mt-0.5">
                                            {completedCount} of {checklist.length} sections completed • Improve your visibility to recruiters.
                                        </p>
                                    </div>
                                </div>
                                <Link href="/candidate/profile" className="shrink-0">
                                    <Button size="sm" className="bg-[#B9F12F] hover:bg-[#a6dc24] text-[#061D29] font-bold text-xs">
                                        Edit Profile
                                    </Button>
                                </Link>
                            </div>
                            <div className="w-full h-2 bg-white/15 rounded-full overflow-hidden mt-4">
                                <div
                                    className="h-full bg-[#B9F12F] rounded-full transition-all duration-500"
                                    style={{ width: `${completionPct}%` }}
                                />
                            </div>
                        </CardHeader>
                        <CardContent className="p-4 sm:p-5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {checklist.map((item) => {
                                    const meta = CHECKLIST_META[item.key] || {
                                        sectionId: 'section-personal',
                                        icon: CheckCircle2,
                                        action: 'Complete Now',
                                        description: 'Keep this section updated',
                                    }
                                    const Icon = meta.icon
                                    return (
                                        <Link
                                            key={item.key}
                                            href={`/candidate/profile#${meta.sectionId}`}
                                            className={`group p-3.5 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                                                item.completed
                                                    ? 'bg-emerald-50/40 border-emerald-200 hover:border-emerald-300'
                                                    : item.required
                                                    ? 'bg-amber-50/40 border-amber-200 hover:border-[#0B3048]/40'
                                                    : 'bg-white border-slate-200 hover:border-[#0B3048]/40'
                                            }`}
                                        >
                                            <div className="flex items-start gap-3 min-w-0">
                                                <div
                                                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                                        item.completed
                                                            ? 'bg-emerald-100 text-emerald-700'
                                                            : item.required
                                                            ? 'bg-amber-100 text-amber-800'
                                                            : 'bg-slate-100 text-slate-600'
                                                    }`}
                                                >
                                                    <Icon className="w-4 h-4" />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold text-[#061D29] leading-snug">
                                                        {item.label}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                                                        {meta.description}
                                                    </p>
                                                    <div className="mt-1.5">
                                                        {item.completed ? (
                                                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                                                <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B3048] group-hover:underline">
                                                                {item.required && <AlertTriangle className="w-3 h-3 text-amber-600" />}
                                                                {meta.action} →
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </Link>
                                    )
                                })}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Interactive Upcoming Interviews & Recent Updates */}
                    <div className="lg:col-span-5 space-y-6">
                        <Card className="border-slate-200 shadow-sm">
                            <CardHeader className="pb-3 flex flex-row items-center justify-between">
                                <CardTitle className="text-lg text-[#061D29] flex items-center gap-2">
                                    <Calendar className="w-5 h-5 text-[#0B3048]" />
                                    Upcoming Interviews
                                </CardTitle>
                                <Badge variant="outline" className="text-xs font-mono">
                                    {upcomingInterviews.length}
                                </Badge>
                            </CardHeader>
                            <CardContent>
                                {upcomingInterviews.length === 0 ? (
                                    <div className="py-6 text-center space-y-2.5">
                                        <Calendar className="w-9 h-9 text-slate-300 mx-auto" />
                                        <p className="text-sm font-medium text-slate-600">
                                            You don&apos;t have any upcoming interviews.
                                        </p>
                                        <Link href="/candidate/applied">
                                            <Button variant="outline" size="sm" className="text-xs">
                                                View Applications
                                            </Button>
                                        </Link>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {upcomingInterviews.slice(0, 4).map((iv) => {
                                            const st = getInterviewDisplayStatus(iv)
                                            const safeLink = isValidMeetingUrl(iv.meetingLinkOrLocation)
                                                ? iv.meetingLinkOrLocation.trim()
                                                : null
                                            const platform = detectPlatform(safeLink)
                                            const company =
                                                iv.application?.job?.recruiter?.recruiterProfile?.companyName ||
                                                'Hirezium Partner'
                                            return (
                                                <div
                                                    key={iv.id}
                                                    onClick={() => setSelectedInterview(iv)}
                                                    className="cursor-pointer p-3.5 rounded-xl bg-[#FAF9F6] border border-slate-200 hover:border-[#0B3048]/50 transition-all space-y-2"
                                                >
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <p className="font-bold text-sm text-[#061D29] truncate">
                                                                {iv.application?.job?.title || 'Interview'}
                                                            </p>
                                                            <p className="text-xs text-slate-600 flex items-center gap-1 mt-0.5 truncate">
                                                                <Building2 className="w-3 h-3 shrink-0" />
                                                                {company} • {iv.roundName}
                                                            </p>
                                                        </div>
                                                        <Badge variant="outline" className={`text-[10px] shrink-0 ${st.badgeClass}`}>
                                                            {st.label}
                                                        </Badge>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                                                        <span className="flex items-center gap-1">
                                                            <Calendar className="w-3.5 h-3.5" />
                                                            {new Date(iv.interviewDate).toLocaleDateString('en-IN', {
                                                                day: '2-digit',
                                                                month: 'short',
                                                                year: 'numeric',
                                                            })}
                                                        </span>
                                                        <span className="flex items-center gap-1">
                                                            <Clock className="w-3.5 h-3.5" />
                                                            {iv.startTime} – {iv.endTime} ({iv.timeZone})
                                                        </span>
                                                        <Badge variant="outline" className="text-[10px] bg-white">
                                                            {iv.mode}{platform ? ` • ${platform}` : ''}
                                                        </Badge>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            className="h-8 text-xs"
                                                            onClick={(e) => {
                                                                e.stopPropagation()
                                                                setSelectedInterview(iv)
                                                            }}
                                                        >
                                                            View Details
                                                        </Button>
                                                        {safeLink ? (
                                                            <a
                                                                href={safeLink}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                onClick={(e) => e.stopPropagation()}
                                                            >
                                                                <Button size="sm" className="h-8 text-xs bg-[#0B3048] hover:bg-[#061D29] text-white gap-1">
                                                                    <Video className="w-3.5 h-3.5 text-[#B9F12F]" />
                                                                    Join Interview
                                                                </Button>
                                                            </a>
                                                        ) : (
                                                            <span className="text-[11px] text-slate-400 italic">
                                                                Meeting link not available yet
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        <Card className="border-slate-200">
                            <CardHeader className="pb-3 flex flex-row items-center justify-between">
                                <CardTitle className="text-lg text-[#061D29]">Recent Application Updates</CardTitle>
                                <Link href="/candidate/applied" className="text-sm font-semibold text-[#0B3048] hover:underline">
                                    View All
                                </Link>
                            </CardHeader>
                            <CardContent>
                                {applications.length === 0 ? (
                                    <p className="text-sm text-slate-500">You have not applied to any jobs yet.</p>
                                ) : (
                                    <div className="space-y-2.5">
                                        {applications.slice(0, 3).map((app) => (
                                            <div key={app.id} className="flex items-center justify-between gap-2 py-2 border-b last:border-0 border-slate-100">
                                                <div className="min-w-0">
                                                    <p className="text-sm font-semibold text-[#061D29] truncate">{app.job?.title}</p>
                                                    <p className="text-xs text-slate-500 truncate">
                                                        {app.job?.recruiter?.recruiterProfile?.companyName || 'Hirezium Partner'}
                                                    </p>
                                                </div>
                                                <ApplicationStatusBadge status={app.status} />
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </section>

                {/* Recommended Jobs */}
                <section className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xl font-heading font-bold text-[#061D29]">
                            Latest Job Openings
                        </h2>
                        <Link
                            href="/candidate/jobs"
                            className="inline-flex items-center gap-1 text-sm font-semibold text-[#0B3048] hover:underline"
                        >
                            Browse All Jobs <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>
                    {loadingJobs ? (
                        <JobCardSkeletonGrid count={3} />
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                            {recommendedJobs.map((job) => (
                                <JobCard
                                    key={job.id}
                                    job={job}
                                    isSaved={savedJobIds.has(job.id)}
                                    onToggleSave={toggleSaveJob}
                                    backContext="/candidate/home"
                                />
                            ))}
                        </div>
                    )}
                </section>
            </div>

            {/* Interview Details Modal */}
            <Dialog open={Boolean(selectedInterview)} onOpenChange={(o) => !o && setSelectedInterview(null)}>
                <DialogContent className="max-w-lg w-[95vw] bg-white rounded-2xl border border-slate-200 p-6">
                    {selectedInterview && (() => {
                        const st = getInterviewDisplayStatus(selectedInterview)
                        const safeLink = isValidMeetingUrl(selectedInterview.meetingLinkOrLocation)
                            ? selectedInterview.meetingLinkOrLocation.trim()
                            : null
                        const platform = detectPlatform(safeLink)
                        const company =
                            selectedInterview.application?.job?.recruiter?.recruiterProfile?.companyName ||
                            'Hirezium Partner'
                        return (
                            <div className="space-y-4 text-sm">
                                <DialogHeader>
                                    <DialogTitle className="text-lg font-bold text-[#061D29] flex items-center justify-between gap-2 pr-6">
                                        <span>{selectedInterview.application?.job?.title || 'Interview Details'}</span>
                                        <Badge variant="outline" className={`text-[10px] ${st.badgeClass}`}>{st.label}</Badge>
                                    </DialogTitle>
                                    <DialogDescription className="text-xs text-slate-600">
                                        {company} • {selectedInterview.roundName}
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="grid grid-cols-2 gap-3 text-xs bg-[#FAF9F6] p-3.5 rounded-xl border border-slate-200">
                                    <div>
                                        <span className="text-slate-500 block">Date</span>
                                        <strong className="text-[#061D29]">
                                            {new Date(selectedInterview.interviewDate).toLocaleDateString('en-IN', {
                                                day: '2-digit',
                                                month: 'long',
                                                year: 'numeric',
                                            })}
                                        </strong>
                                    </div>
                                    <div>
                                        <span className="text-slate-500 block">Time</span>
                                        <strong className="text-[#061D29]">
                                            {selectedInterview.startTime} – {selectedInterview.endTime}
                                        </strong>
                                    </div>
                                    <div>
                                        <span className="text-slate-500 block">Time Zone</span>
                                        <strong className="text-[#061D29]">{selectedInterview.timeZone}</strong>
                                    </div>
                                    <div>
                                        <span className="text-slate-500 block">Mode</span>
                                        <strong className="text-[#061D29]">
                                            {selectedInterview.mode}{platform ? ` (${platform})` : ''}
                                        </strong>
                                    </div>
                                </div>

                                {selectedInterview.meetingLinkOrLocation && (
                                    <div className="space-y-1 text-xs">
                                        <span className="font-semibold text-[#061D29]">Meeting Link / Location</span>
                                        {safeLink ? (
                                            <a
                                                href={safeLink}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex items-center gap-1.5 text-[#0B3048] hover:underline break-all"
                                            >
                                                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                                {safeLink}
                                            </a>
                                        ) : (
                                            <p className="text-slate-600">{selectedInterview.meetingLinkOrLocation}</p>
                                        )}
                                    </div>
                                )}

                                {selectedInterview.instructions && (
                                    <div className="space-y-1 text-xs">
                                        <span className="font-semibold text-[#061D29]">Instructions</span>
                                        <p className="text-slate-700 whitespace-pre-wrap bg-slate-50 p-3 rounded-lg border border-slate-200">
                                            {selectedInterview.instructions}
                                        </p>
                                    </div>
                                )}

                                <div className="flex flex-wrap justify-end gap-2 pt-2">
                                    {safeLink ? (
                                        <a href={safeLink} target="_blank" rel="noopener noreferrer">
                                            <Button className="bg-[#0B3048] hover:bg-[#061D29] text-white gap-1.5">
                                                <Video className="w-4 h-4 text-[#B9F12F]" />
                                                Join Interview
                                            </Button>
                                        </a>
                                    ) : (
                                        <span className="text-xs text-slate-400 italic self-center mr-auto">
                                            Meeting link not available yet
                                        </span>
                                    )}
                                    <Button variant="outline" onClick={() => setSelectedInterview(null)}>
                                        Close
                                    </Button>
                                </div>
                            </div>
                        )
                    })()}
                </DialogContent>
            </Dialog>
        </div>
    )
}
