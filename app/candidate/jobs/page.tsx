'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Search, MapPin, SlidersHorizontal, X, Briefcase } from 'lucide-react'
import { JobCard } from '@/components/shared/JobCard'
import { JobCardSkeletonGrid, EmptyState } from '@/components/shared/LoadingSkeletons'

function CandidateJobsContent() {
    const router = useRouter()
    const searchParams = useSearchParams()

    const [jobs, setJobs] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [loadingMore, setLoadingMore] = useState(false)
    const [totalJobs, setTotalJobs] = useState(0)
    const [page, setPage] = useState(1)
    const [totalPages, setTotalPages] = useState(1)
    const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set())
    const [showFiltersSheet, setShowFiltersSheet] = useState(false)

    const [keyword, setKeyword] = useState(searchParams?.get('keyword') || '')
    const [location, setLocation] = useState(searchParams?.get('location') || '')
    const [jobType, setJobType] = useState(searchParams?.get('jobType') || '')
    const [workMode, setWorkMode] = useState(searchParams?.get('workMode') || '')
    const [experience, setExperience] = useState(searchParams?.get('experience') || '')
    const [skills, setSkills] = useState(searchParams?.get('skills') || '')
    const [sort, setSort] = useState(searchParams?.get('sort') || 'newest')

    useEffect(() => {
        setKeyword(searchParams?.get('keyword') || '')
        setLocation(searchParams?.get('location') || '')
        setJobType(searchParams?.get('jobType') || '')
        setWorkMode(searchParams?.get('workMode') || '')
        setExperience(searchParams?.get('experience') || '')
        setSkills(searchParams?.get('skills') || '')
        setSort(searchParams?.get('sort') || 'newest')
        fetchJobs(1, false)
        fetchSavedJobs()
    }, [searchParams])

    const buildQueryParams = (targetPage: number) => {
        const params = new URLSearchParams()
        const kw = searchParams?.get('keyword') || ''
        const loc = searchParams?.get('location') || ''
        const jt = searchParams?.get('jobType') || ''
        const wm = searchParams?.get('workMode') || ''
        const exp = searchParams?.get('experience') || ''
        const sk = searchParams?.get('skills') || ''
        const srt = searchParams?.get('sort') || 'newest'

        if (kw) params.set('keyword', kw)
        if (loc) params.set('location', loc)
        if (jt) params.set('jobType', jt)
        if (wm) params.set('workMode', wm)
        if (exp) params.set('experience', exp)
        if (sk) params.set('skills', sk)
        if (srt) params.set('sort', srt)
        params.set('page', String(targetPage))
        params.set('limit', '12')
        return params
    }

    const fetchJobs = async (targetPage: number, append: boolean) => {
        if (append) setLoadingMore(true)
        else setLoading(true)

        try {
            const params = buildQueryParams(targetPage)
            const res = await fetch(`/api/jobs?${params.toString()}`)
            if (res.ok) {
                const data = await res.json()
                setJobs((prev) => (append ? [...prev, ...(data.jobs || [])] : data.jobs || []))
                setTotalJobs(data.pagination?.total || 0)
                setPage(data.pagination?.page || targetPage)
                setTotalPages(data.pagination?.totalPages || 1)
            }
        } catch (err) {
            console.error('Failed to fetch jobs:', err)
        } finally {
            setLoading(false)
            setLoadingMore(false)
        }
    }

    const fetchSavedJobs = async () => {
        try {
            const res = await fetch('/api/saved-jobs', {

            })
            if (res.ok) {
                const data = await res.json()
                setSavedJobIds(new Set((data.savedJobs || []).map((s: any) => s.jobId)))
            }
        } catch (err) {
            console.error('Failed to fetch saved jobs:', err)
        }
    }

    const applyFilters = () => {
        const params = new URLSearchParams()
        if (keyword.trim()) params.set('keyword', keyword.trim())
        if (location.trim()) params.set('location', location.trim())
        if (jobType) params.set('jobType', jobType)
        if (workMode) params.set('workMode', workMode)
        if (experience.trim()) params.set('experience', experience.trim())
        if (skills.trim()) params.set('skills', skills.trim())
        if (sort && sort !== 'newest') params.set('sort', sort)
        setShowFiltersSheet(false)
        router.push(`/candidate/jobs?${params.toString()}`)
    }

    const clearFilters = () => {
        setKeyword('')
        setLocation('')
        setJobType('')
        setWorkMode('')
        setExperience('')
        setSkills('')
        setSort('newest')
        setShowFiltersSheet(false)
        router.push('/candidate/jobs')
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
        }
    }

    const activeFilterChips: Array<{ key: string; label: string }> = []
    if (searchParams?.get('keyword')) activeFilterChips.push({ key: 'keyword', label: `Keyword: ${searchParams.get('keyword')}` })
    if (searchParams?.get('location')) activeFilterChips.push({ key: 'location', label: `Location: ${searchParams.get('location')}` })
    if (searchParams?.get('jobType')) activeFilterChips.push({ key: 'jobType', label: `Type: ${searchParams.get('jobType')}` })
    if (searchParams?.get('workMode')) activeFilterChips.push({ key: 'workMode', label: `Mode: ${searchParams.get('workMode')}` })
    if (searchParams?.get('experience')) activeFilterChips.push({ key: 'experience', label: `Exp: ${searchParams.get('experience')}` })
    if (searchParams?.get('skills')) activeFilterChips.push({ key: 'skills', label: `Skills: ${searchParams.get('skills')}` })

    const currentBackUrl = `/candidate/jobs${searchParams?.toString() ? `?${searchParams.toString()}` : ''}`

    return (
        <div className="py-5 sm:py-8">
            <div className="container mx-auto px-4 max-w-7xl space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#061D29]">
                            Browse Jobs
                        </h1>
                        <p className="text-sm text-slate-600 mt-0.5">
                            {loading ? 'Loading active positions...' : `Showing ${jobs.length} of ${totalJobs} active positions`}
                        </p>
                    </div>
                </div>

                {/* Compact Filter Toolbar */}
                <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-4 shadow-sm space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <div className="sm:col-span-4 relative">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <Input
                                value={keyword}
                                onChange={(e) => setKeyword(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                placeholder="Role, keyword, company..."
                                className="pl-9 text-base min-h-[44px]"
                            />
                        </div>
                        <div className="sm:col-span-3 relative">
                            <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <Input
                                value={location}
                                onChange={(e) => setLocation(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && applyFilters()}
                                placeholder="City or Remote"
                                className="pl-9 text-base min-h-[44px]"
                            />
                        </div>
                        <div className="sm:col-span-2 hidden lg:block">
                            <select
                                value={workMode}
                                onChange={(e) => setWorkMode(e.target.value)}
                                aria-label="Work mode"
                                className="w-full h-11 px-3 rounded-md border border-slate-200 bg-white text-sm"
                            >
                                <option value="">All Work Modes</option>
                                <option value="ON_SITE">On-Site</option>
                                <option value="HYBRID">Hybrid</option>
                                <option value="REMOTE">Remote</option>
                            </select>
                        </div>
                        <div className="sm:col-span-3 flex gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setShowFiltersSheet(true)}
                                className="flex-1 min-h-[44px] border-slate-300"
                            >
                                <SlidersHorizontal className="w-4 h-4 mr-2" />
                                Filters
                            </Button>
                            <Button
                                type="button"
                                onClick={applyFilters}
                                className="flex-1 min-h-[44px] bg-[#0B3048] hover:bg-[#061D29] text-[#FAF9F6]"
                            >
                                Search
                            </Button>
                        </div>
                    </div>

                    {/* Active Filter Chips */}
                    {activeFilterChips.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                            {activeFilterChips.map((chip) => (
                                <span
                                    key={chip.key}
                                    className="inline-flex items-center gap-1.5 text-xs bg-[#0B3048]/10 text-[#0B3048] px-2.5 py-1 rounded-full font-medium"
                                >
                                    {chip.label}
                                </span>
                            ))}
                            <button
                                type="button"
                                onClick={clearFilters}
                                className="text-xs font-semibold text-rose-600 hover:underline px-2 py-1"
                            >
                                Clear all
                            </button>
                        </div>
                    )}
                </div>

                {/* Jobs Grid */}
                {loading ? (
                    <JobCardSkeletonGrid count={6} />
                ) : jobs.length === 0 ? (
                    <EmptyState
                        icon={<Briefcase className="w-10 h-10" />}
                        title="No matching jobs found"
                        description="Try adjusting your search keywords, location, or filters."
                        action={
                            <Button onClick={clearFilters} className="min-h-[44px] bg-[#0B3048] text-white">
                                Clear Filters
                            </Button>
                        }
                    />
                ) : (
                    <>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                            {jobs.map((job) => (
                                <JobCard
                                    key={job.id}
                                    job={job}
                                    isSaved={savedJobIds.has(job.id)}
                                    onToggleSave={toggleSaveJob}
                                    backContext={currentBackUrl}
                                />
                            ))}
                        </div>

                        {page < totalPages && (
                            <div className="flex justify-center pt-4">
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={loadingMore}
                                    onClick={() => fetchJobs(page + 1, true)}
                                    className="min-h-[44px] px-8 border-[#0B3048] text-[#0B3048] hover:bg-[#0B3048] hover:text-white font-semibold"
                                >
                                    {loadingMore ? 'Loading more jobs...' : `Load More Jobs (${totalJobs - jobs.length} remaining)`}
                                </Button>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* Filter Bottom Sheet / Modal */}
            {showFiltersSheet && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
                    <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 max-h-[85vh] overflow-y-auto space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <h2 className="text-lg font-bold text-[#061D29]">Filter Jobs</h2>
                            <button
                                type="button"
                                onClick={() => setShowFiltersSheet(false)}
                                aria-label="Close filters"
                                className="p-2 rounded-lg hover:bg-slate-100"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="text-sm font-medium text-[#061D29] block mb-1">Job Type</label>
                                <select
                                    value={jobType}
                                    onChange={(e) => setJobType(e.target.value)}
                                    className="w-full h-11 px-3 rounded-lg border border-slate-200 text-base"
                                >
                                    <option value="">All Types</option>
                                    <option value="FULL_TIME">Full-Time</option>
                                    <option value="PART_TIME">Part-Time</option>
                                    <option value="CONTRACT">Contract</option>
                                    <option value="INTERNSHIP">Internship</option>
                                </select>
                            </div>
                            <div>
                                <label className="text-sm font-medium text-[#061D29] block mb-1">Work Mode</label>
                                <select
                                    value={workMode}
                                    onChange={(e) => setWorkMode(e.target.value)}
                                    className="w-full h-11 px-3 rounded-lg border border-slate-200 text-base"
                                >
                                    <option value="">All Modes</option>
                                    <option value="ON_SITE">On-Site</option>
                                    <option value="HYBRID">Hybrid</option>
                                    <option value="REMOTE">Remote</option>
                                </select>
                            </div>
                            <div>
                                <label className="text-sm font-medium text-[#061D29] block mb-1">Experience</label>
                                <Input
                                    value={experience}
                                    onChange={(e) => setExperience(e.target.value)}
                                    placeholder="e.g. 0-2 years, Fresher"
                                    className="text-base min-h-[44px]"
                                />
                            </div>
                            <div>
                                <label className="text-sm font-medium text-[#061D29] block mb-1">Sort By</label>
                                <select
                                    value={sort}
                                    onChange={(e) => setSort(e.target.value)}
                                    className="w-full h-11 px-3 rounded-lg border border-slate-200 text-base"
                                >
                                    <option value="newest">Newest First</option>
                                    <option value="oldest">Oldest First</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="text-sm font-medium text-[#061D29] block mb-1">Skills (comma-separated)</label>
                            <Input
                                value={skills}
                                onChange={(e) => setSkills(e.target.value)}
                                placeholder="e.g. React, TypeScript, Sales"
                                className="text-base min-h-[44px]"
                            />
                        </div>

                        <div className="flex gap-3 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={clearFilters}
                                className="flex-1 min-h-[44px]"
                            >
                                Clear
                            </Button>
                            <Button
                                type="button"
                                onClick={applyFilters}
                                className="flex-1 min-h-[44px] bg-[#0B3048] text-white"
                            >
                                Show Results
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default function CandidateJobsPage() {
    return (
        <Suspense fallback={<div className="container mx-auto px-4 py-8"><JobCardSkeletonGrid count={6} /></div>}>
            <CandidateJobsContent />
        </Suspense>
    )
}
