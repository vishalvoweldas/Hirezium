'use client'

import { useState, useEffect, useMemo, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import {
    MapPin,
    Briefcase,
    Clock,
    Search,
    Filter,
    X,
    ChevronDown,
    LayoutGrid,
    List,
    CheckCircle2,
    ArrowUpRight,
    ArrowRight,
    Sparkles,
    UserCheck,
    Building2,
    DollarSign,
    Layers
} from 'lucide-react'

function JobsPageContent() {
    const searchParams = useSearchParams()
    const router = useRouter()

    const initialSearch = searchParams.get('search') || ''
    const initialLocation = searchParams.get('location') || ''

    const [jobs, setJobs] = useState<any[]>([])
    const [loading, setLoading] = useState(true)

    // Search and filters state
    const [searchQuery, setSearchQuery] = useState(initialSearch)
    const [locationQuery, setLocationQuery] = useState(initialLocation)
    const [selectedExpDropdown, setSelectedExpDropdown] = useState('ALL')
    const [selectedWorkModeDropdown, setSelectedWorkModeDropdown] = useState('ALL')

    // Sidebar filter states
    const [selectedJobTypes, setSelectedJobTypes] = useState<string[]>([])
    const [selectedExpLevels, setSelectedExpLevels] = useState<string[]>([])
    const [selectedWorkModes, setSelectedWorkModes] = useState<string[]>([])
    const [selectedLocations, setSelectedLocations] = useState<string[]>([])
    const [selectedSkills, setSelectedSkills] = useState<string[]>([])

    // Sidebar filter search inputs
    const [locationFilterSearch, setLocationFilterSearch] = useState('')
    const [skillFilterSearch, setSkillFilterSearch] = useState('')

    // Layout & Sort
    const [sortBy, setSortBy] = useState<'newest' | 'title'>('newest')
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

    useEffect(() => {
        fetchJobs()
    }, [])

    const fetchJobs = async () => {
        try {
            const res = await fetch('/api/jobs?limit=1000')
            const data = await res.json()
            setJobs(data.jobs || [])
        } catch (error) {
            console.error('Failed to fetch jobs:', error)
        } finally {
            setLoading(false)
        }
    }

    // Dynamic Filter Categories derived from actual job data
    const filterOptions = useMemo(() => {
        const locations = new Map<string, number>()
        const skills = new Map<string, number>()
        const workModes = { ON_SITE: 0, HYBRID: 0, REMOTE: 0 }
        const jobTypes = { FULL_TIME: 0, PART_TIME: 0, CONTRACT: 0, INTERNSHIP: 0 }
        const expLevels = { freshers: 0, junior: 0, senior: 0 }

        jobs.forEach((j) => {
            // Work Modes
            if (j.workMode in workModes) workModes[j.workMode as keyof typeof workModes]++

            // Job Types
            if (j.jobType in jobTypes) jobTypes[j.jobType as keyof typeof jobTypes]++

            // Locations
            if (j.location) {
                const loc = j.location.split(',')[0].trim()
                locations.set(loc, (locations.get(loc) || 0) + 1)
            }

            // Experience
            const expStr = String(j.experience || '').toLowerCase()
            if (expStr.includes('fresher') || expStr.includes('0') || expStr.includes('entry')) expLevels.freshers++
            else if (expStr.includes('5') || expStr.includes('senior') || expStr.includes('lead')) expLevels.senior++
            else expLevels.junior++

            // Skills
            if (Array.isArray(j.skills)) {
                j.skills.forEach((s: string) => {
                    const clean = s.trim()
                    if (clean) skills.set(clean, (skills.get(clean) || 0) + 1)
                })
            }
        })

        return {
            locations: Array.from(locations.entries()).sort((a, b) => b[1] - a[1]),
            skills: Array.from(skills.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10),
            workModes,
            jobTypes,
            expLevels,
        }
    }, [jobs])

    // Filter Logic
    const filteredJobs = useMemo(() => {
        return jobs.filter((job) => {
            // Text Search
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase()
                const matchesTitle = job.title?.toLowerCase().includes(q)
                const matchesCompany = job.companyName?.toLowerCase().includes(q) || job.recruiter?.recruiterProfile?.companyName?.toLowerCase().includes(q)
                const matchesSkills = Array.isArray(job.skills) && job.skills.some((s: string) => s.toLowerCase().includes(q))
                if (!matchesTitle && !matchesCompany && !matchesSkills) return false
            }

            // Location Top Search
            if (locationQuery.trim()) {
                const locQ = locationQuery.toLowerCase()
                if (!job.location?.toLowerCase().includes(locQ)) return false
            }

            // Experience Top Dropdown
            if (selectedExpDropdown !== 'ALL') {
                const expStr = String(job.experience || '').toLowerCase()
                if (selectedExpDropdown === 'FRESHER' && !expStr.includes('fresher') && !expStr.includes('0')) return false
                if (selectedExpDropdown === 'EXPERIENCED' && expStr.includes('fresher')) return false
            }

            // Work Mode Top Dropdown
            if (selectedWorkModeDropdown !== 'ALL' && job.workMode !== selectedWorkModeDropdown) {
                return false
            }

            // Sidebar: Job Type
            if (selectedJobTypes.length > 0 && !selectedJobTypes.includes(job.jobType)) {
                return false
            }

            // Sidebar: Work Mode
            if (selectedWorkModes.length > 0 && !selectedWorkModes.includes(job.workMode)) {
                return false
            }

            // Sidebar: Experience Levels
            if (selectedExpLevels.length > 0) {
                const expStr = String(job.experience || '').toLowerCase()
                const isFresher = expStr.includes('fresher') || expStr.includes('0')
                const isSenior = expStr.includes('5') || expStr.includes('senior') || expStr.includes('lead')
                const isMid = !isFresher && !isSenior

                const matched =
                    (selectedExpLevels.includes('freshers') && isFresher) ||
                    (selectedExpLevels.includes('junior') && isMid) ||
                    (selectedExpLevels.includes('senior') && isSenior)

                if (!matched) return false
            }

            // Sidebar: Location Filter
            if (selectedLocations.length > 0) {
                const matchedLoc = selectedLocations.some((l) =>
                    job.location?.toLowerCase().includes(l.toLowerCase())
                )
                if (!matchedLoc) return false
            }

            // Sidebar: Skills Filter
            if (selectedSkills.length > 0) {
                const hasSkill = selectedSkills.some((s) =>
                    Array.isArray(job.skills) && job.skills.some((js: string) => js.toLowerCase() === s.toLowerCase())
                )
                if (!hasSkill) return false
            }

            return true
        }).sort((a, b) => {
            if (sortBy === 'title') return a.title.localeCompare(b.title)
            return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        })
    }, [
        jobs,
        searchQuery,
        locationQuery,
        selectedExpDropdown,
        selectedWorkModeDropdown,
        selectedJobTypes,
        selectedWorkModes,
        selectedExpLevels,
        selectedLocations,
        selectedSkills,
        sortBy
    ])

    const clearAllFilters = () => {
        setSearchQuery('')
        setLocationQuery('')
        setSelectedExpDropdown('ALL')
        setSelectedWorkModeDropdown('ALL')
        setSelectedJobTypes([])
        setSelectedWorkModes([])
        setSelectedExpLevels([])
        setSelectedLocations([])
        setSelectedSkills([])
        setLocationFilterSearch('')
        setSkillFilterSearch('')
    }

    const toggleFilterItem = (list: string[], setList: (v: string[]) => void, item: string) => {
        if (list.includes(item)) {
            setList(list.filter((i) => i !== item))
        } else {
            setList([...list, item])
        }
    }

    const hasActiveFilters =
        searchQuery ||
        locationQuery ||
        selectedExpDropdown !== 'ALL' ||
        selectedWorkModeDropdown !== 'ALL' ||
        selectedJobTypes.length > 0 ||
        selectedWorkModes.length > 0 ||
        selectedExpLevels.length > 0 ||
        selectedLocations.length > 0 ||
        selectedSkills.length > 0

    return (
        <div className="min-h-screen bg-[#FAF9F6] flex flex-col font-sans">
            {/* Global Navbar */}
            <Navbar />

            {/* Hero Section */}
            <section className="find-jobs-hero relative bg-[#061D29] text-white pt-10 pb-16 md:py-16 border-b border-white/10 overflow-hidden">
                <div className="container mx-auto px-4 sm:px-6 relative z-10 max-w-7xl">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center mb-10">

                        {/* Left Column: Heading & Description */}
                        <div className="lg:col-span-6 w-full min-w-0 space-y-4 text-left">

                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 backdrop-blur-md">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#B9F12F] shrink-0" />

                                <span className="text-xs font-bold tracking-wider text-[#B9F12F] uppercase">
                                    {jobs.length} Verified Hiring Positions
                                </span>
                            </div>

                            <h1 className="text-4xl sm:text-5xl font-heading font-extrabold tracking-tight leading-tight text-white">
                                Find Your Next <br />
                                <span className="text-[#B9F12F]">
                                    Opportunity
                                </span>
                            </h1>

                            <p className="text-sm sm:text-base text-[#A9BEC7] leading-relaxed max-w-xl">
                                Browse verified openings across multiple industries and locations.
                            </p>

                        </div>

                        {/* Right Column: Background Artwork Space */}
                        <div
                            className="hidden lg:block lg:col-span-6 min-h-[224px]"
                            aria-hidden="true"
                        />

                    </div>

                    {/* Advanced Job Search Bar */}
                    <div className="bg-[#082733]/90 border border-white/15 rounded-2xl p-3 backdrop-blur-xl shadow-2xl">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
                            {/* Keyword */}
                            <div className="lg:col-span-4 flex items-center px-3.5 py-2 rounded-xl bg-white/5 border border-white/10">
                                <Search className="text-[#B9F12F] mr-2.5 w-4 h-4 shrink-0" />
                                <input
                                    type="text"
                                    placeholder="Job title, skill, or keyword"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full outline-none text-white text-xs sm:text-sm placeholder:text-[#A9BEC7]/60 bg-transparent font-medium"
                                />
                            </div>

                            {/* Location */}
                            <div className="lg:col-span-3 flex items-center px-3.5 py-2 rounded-xl bg-white/5 border border-white/10">
                                <MapPin className="text-[#B9F12F] mr-2.5 w-4 h-4 shrink-0" />
                                <input
                                    type="text"
                                    placeholder="Location (city or state)"
                                    value={locationQuery}
                                    onChange={(e) => setLocationQuery(e.target.value)}
                                    className="w-full outline-none text-white text-xs sm:text-sm placeholder:text-[#A9BEC7]/60 bg-transparent font-medium"
                                />
                            </div>

                            {/* Experience Dropdown */}
                            <div className="lg:col-span-2 flex items-center px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs">
                                <Briefcase className="text-[#B9F12F] mr-2 w-3.5 h-3.5 shrink-0" />
                                <select
                                    value={selectedExpDropdown}
                                    onChange={(e) => setSelectedExpDropdown(e.target.value)}
                                    className="w-full bg-transparent text-white outline-none cursor-pointer font-medium"
                                >
                                    <option value="ALL" className="bg-[#082733] text-white">Experience: All</option>
                                    <option value="FRESHER" className="bg-[#082733] text-white">Freshers (0-1 Yrs)</option>
                                    <option value="EXPERIENCED" className="bg-[#082733] text-white">Experienced (2+ Yrs)</option>
                                </select>
                            </div>

                            {/* Work Mode Dropdown */}
                            <div className="lg:col-span-2 flex items-center px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs">
                                <Layers className="text-[#B9F12F] mr-2 w-3.5 h-3.5 shrink-0" />
                                <select
                                    value={selectedWorkModeDropdown}
                                    onChange={(e) => setSelectedWorkModeDropdown(e.target.value)}
                                    className="w-full bg-transparent text-white outline-none cursor-pointer font-medium"
                                >
                                    <option value="ALL" className="bg-[#082733] text-white">Work Mode: All</option>
                                    <option value="ON_SITE" className="bg-[#082733] text-white">On-site</option>
                                    <option value="REMOTE" className="bg-[#082733] text-white">Remote</option>
                                    <option value="HYBRID" className="bg-[#082733] text-white">Hybrid</option>
                                </select>
                            </div>

                            {/* Search Button */}
                            <div className="lg:col-span-1">
                                <Button
                                    onClick={() => { }}
                                    className="w-full h-10 bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold text-xs rounded-xl shadow-md flex items-center justify-center gap-1 shrink-0"
                                >
                                    <span>Filter</span>
                                </Button>
                            </div>
                        </div>

                        {/* Popular Filter Chips */}
                        <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-[#A9BEC7] text-[11px] font-semibold mr-1">Popular Filters:</span>
                            {[
                                { label: 'Full Time', action: () => toggleFilterItem(selectedJobTypes, setSelectedJobTypes, 'FULL_TIME'), active: selectedJobTypes.includes('FULL_TIME') },
                                { label: 'Freshers', action: () => toggleFilterItem(selectedExpLevels, setSelectedExpLevels, 'freshers'), active: selectedExpLevels.includes('freshers') },
                                { label: 'On-site', action: () => toggleFilterItem(selectedWorkModes, setSelectedWorkModes, 'ON_SITE'), active: selectedWorkModes.includes('ON_SITE') },
                                { label: 'Remote', action: () => toggleFilterItem(selectedWorkModes, setSelectedWorkModes, 'REMOTE'), active: selectedWorkModes.includes('REMOTE') },
                                { label: 'Hyderabad', action: () => setLocationQuery('Hyderabad'), active: locationQuery.toLowerCase().includes('hyderabad') },
                                { label: 'Customer Support', action: () => setSearchQuery('Customer Support'), active: searchQuery.toLowerCase().includes('customer support') },
                            ].map((chip, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={chip.action}
                                    className={`px-3 py-1 rounded-full transition-all text-[11px] font-medium ${chip.active
                                        ? 'bg-[#B9F12F] text-[#0B3048] font-bold shadow-xs'
                                        : 'bg-white/5 border border-white/10 text-[#F2F0E9] hover:bg-white/10'
                                        }`}
                                >
                                    {chip.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* Main Content Area: 2-Column Desktop Layout */}
            <div className="container mx-auto px-4 sm:px-6 py-10 max-w-7xl">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    {/* Left Column: Filter Sidebar */}
                    <div className="lg:col-span-3 space-y-6">
                        <Card className="bg-white border-[#E6E2D6] shadow-xs rounded-2xl p-5 sticky top-24">
                            <div className="flex items-center justify-between pb-4 border-b border-[#E6E2D6]">
                                <div className="flex items-center gap-2">
                                    <Filter className="w-4 h-4 text-[#0B3048]" />
                                    <span className="font-heading font-bold text-sm text-[#0B2536]">Filter Jobs</span>
                                </div>
                                {hasActiveFilters && (
                                    <button
                                        onClick={clearAllFilters}
                                        className="text-[11px] font-bold text-[#0B3048] hover:underline"
                                    >
                                        Clear All
                                    </button>
                                )}
                            </div>

                            <div className="space-y-5 pt-4">
                                {/* Job Type */}
                                <div>
                                    <h4 className="text-xs font-bold text-[#0B2536] mb-2.5">Job Type</h4>
                                    <div className="space-y-2">
                                        {[
                                            { id: 'FULL_TIME', label: 'Full Time', count: filterOptions.jobTypes.FULL_TIME },
                                            { id: 'PART_TIME', label: 'Part Time', count: filterOptions.jobTypes.PART_TIME },
                                            { id: 'CONTRACT', label: 'Contract', count: filterOptions.jobTypes.CONTRACT },
                                            { id: 'INTERNSHIP', label: 'Internship', count: filterOptions.jobTypes.INTERNSHIP },
                                        ].map((t) => (
                                            <label key={t.id} className="flex items-center justify-between text-xs text-[#536775] cursor-pointer hover:text-[#0B2536]">
                                                <div className="flex items-center gap-2">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedJobTypes.includes(t.id)}
                                                        onChange={() => toggleFilterItem(selectedJobTypes, setSelectedJobTypes, t.id)}
                                                        className="w-3.5 h-3.5 rounded text-[#0B3048] focus:ring-[#0B3048] border-[#E6E2D6]"
                                                    />
                                                    <span>{t.label}</span>
                                                </div>
                                                <span className="text-[11px] text-[#A9BEC7]">({t.count})</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>

                                {/* Experience Level */}
                                <div className="pt-3 border-t border-[#E6E2D6]">
                                    <h4 className="text-xs font-bold text-[#0B2536] mb-2.5">Experience Level</h4>
                                    <div className="space-y-2">
                                        {[
                                            { id: 'freshers', label: 'Freshers', count: filterOptions.expLevels.freshers },
                                            { id: 'junior', label: '0 – 5 Years', count: filterOptions.expLevels.junior },
                                            { id: 'senior', label: '5+ Years', count: filterOptions.expLevels.senior },
                                        ].map((e) => (
                                            <label key={e.id} className="flex items-center justify-between text-xs text-[#536775] cursor-pointer hover:text-[#0B2536]">
                                                <div className="flex items-center gap-2">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedExpLevels.includes(e.id)}
                                                        onChange={() => toggleFilterItem(selectedExpLevels, setSelectedExpLevels, e.id)}
                                                        className="w-3.5 h-3.5 rounded text-[#0B3048] focus:ring-[#0B3048] border-[#E6E2D6]"
                                                    />
                                                    <span>{e.label}</span>
                                                </div>
                                                <span className="text-[11px] text-[#A9BEC7]">({e.count})</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>

                                {/* Work Mode */}
                                <div className="pt-3 border-t border-[#E6E2D6]">
                                    <h4 className="text-xs font-bold text-[#0B2536] mb-2.5">Work Mode</h4>
                                    <div className="space-y-2">
                                        {[
                                            { id: 'ON_SITE', label: 'On-site', count: filterOptions.workModes.ON_SITE },
                                            { id: 'HYBRID', label: 'Hybrid', count: filterOptions.workModes.HYBRID },
                                            { id: 'REMOTE', label: 'Remote', count: filterOptions.workModes.REMOTE },
                                        ].map((w) => (
                                            <label key={w.id} className="flex items-center justify-between text-xs text-[#536775] cursor-pointer hover:text-[#0B2536]">
                                                <div className="flex items-center gap-2">
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedWorkModes.includes(w.id)}
                                                        onChange={() => toggleFilterItem(selectedWorkModes, setSelectedWorkModes, w.id)}
                                                        className="w-3.5 h-3.5 rounded text-[#0B3048] focus:ring-[#0B3048] border-[#E6E2D6]"
                                                    />
                                                    <span>{w.label}</span>
                                                </div>
                                                <span className="text-[11px] text-[#A9BEC7]">({w.count})</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>

                                {/* Location */}
                                {filterOptions.locations.length > 0 && (
                                    <div className="pt-3 border-t border-[#E6E2D6]">
                                        <h4 className="text-xs font-bold text-[#0B2536] mb-2.5">Location</h4>
                                        <div className="relative mb-2">
                                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-[#A9BEC7]" />
                                            <input
                                                type="text"
                                                placeholder="Search location..."
                                                value={locationFilterSearch}
                                                onChange={(e) => setLocationFilterSearch(e.target.value)}
                                                className="w-full pl-7 pr-2 py-1 text-[11px] rounded-lg border border-[#E6E2D6] outline-none"
                                            />
                                        </div>
                                        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                                            {filterOptions.locations
                                                .filter(([loc]) => !locationFilterSearch || loc.toLowerCase().includes(locationFilterSearch.toLowerCase()))
                                                .slice(0, 6)
                                                .map(([loc, count]) => (
                                                    <label key={loc} className="flex items-center justify-between text-xs text-[#536775] cursor-pointer hover:text-[#0B2536]">
                                                        <div className="flex items-center gap-2 truncate">
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedLocations.includes(loc)}
                                                                onChange={() => toggleFilterItem(selectedLocations, setSelectedLocations, loc)}
                                                                className="w-3.5 h-3.5 rounded text-[#0B3048] focus:ring-[#0B3048] border-[#E6E2D6]"
                                                            />
                                                            <span className="truncate">{loc}</span>
                                                        </div>
                                                        <span className="text-[11px] text-[#A9BEC7]">({count})</span>
                                                    </label>
                                                ))}
                                        </div>
                                    </div>
                                )}

                                {/* Skills */}
                                {filterOptions.skills.length > 0 && (
                                    <div className="pt-3 border-t border-[#E6E2D6]">
                                        <h4 className="text-xs font-bold text-[#0B2536] mb-2.5">Skills</h4>
                                        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                                            {filterOptions.skills.map(([skill, count]) => (
                                                <label key={skill} className="flex items-center justify-between text-xs text-[#536775] cursor-pointer hover:text-[#0B2536]">
                                                    <div className="flex items-center gap-2 truncate">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedSkills.includes(skill)}
                                                            onChange={() => toggleFilterItem(selectedSkills, setSelectedSkills, skill)}
                                                            className="w-3.5 h-3.5 rounded text-[#0B3048] focus:ring-[#0B3048] border-[#E6E2D6]"
                                                        />
                                                        <span className="truncate">{skill}</span>
                                                    </div>
                                                    <span className="text-[11px] text-[#A9BEC7]">({count})</span>
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={clearAllFilters}
                                    className="w-full text-xs border-[#E6E2D6] text-[#0B3048] hover:bg-[#F2F0E9] font-semibold mt-2"
                                >
                                    Clear All Filters
                                </Button>
                            </div>
                        </Card>
                    </div>

                    {/* Right Column: Job Results */}
                    <div className="lg:col-span-9 space-y-6">
                        {/* Results Toolbar */}
                        <div className="bg-white border border-[#E6E2D6] rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <span className="font-heading font-extrabold text-base sm:text-lg text-[#0B2536]">
                                    {filteredJobs.length} Jobs Found
                                </span>
                                {hasActiveFilters && (
                                    <Badge variant="secondary" className="bg-[#B9F12F]/20 text-[#0B3048] border-[#B9F12F]/40 text-[10px]">
                                        Filtered
                                    </Badge>
                                )}
                            </div>

                            <div className="flex items-center gap-3">
                                {/* Sort */}
                                <div className="flex items-center gap-1.5 text-xs text-[#536775]">
                                    <span>Sort by:</span>
                                    <select
                                        value={sortBy}
                                        onChange={(e) => setSortBy(e.target.value as any)}
                                        className="bg-[#FAF9F6] border border-[#E6E2D6] rounded-lg px-2.5 py-1 text-xs text-[#0B2536] font-medium outline-none cursor-pointer"
                                    >
                                        <option value="newest">Newest First</option>
                                        <option value="title">Title (A-Z)</option>
                                    </select>
                                </div>

                                {/* Grid/List toggle */}
                                <div className="flex items-center border border-[#E6E2D6] rounded-lg p-0.5 bg-[#FAF9F6]">
                                    <button
                                        onClick={() => setViewMode('grid')}
                                        className={`p-1.5 rounded-md transition-colors ${viewMode === 'grid' ? 'bg-[#0B3048] text-[#B9F12F]' : 'text-[#8C877A] hover:text-[#0B3048]'}`}
                                        title="Grid view"
                                    >
                                        <LayoutGrid className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        onClick={() => setViewMode('list')}
                                        className={`p-1.5 rounded-md transition-colors ${viewMode === 'list' ? 'bg-[#0B3048] text-[#B9F12F]' : 'text-[#8C877A] hover:text-[#0B3048]'}`}
                                        title="List view"
                                    >
                                        <List className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Jobs Listing */}
                        {loading ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                {[1, 2, 3, 4].map((i) => (
                                    <Card key={i} className="bg-white border-[#E6E2D6] p-6 space-y-4">
                                        <Skeleton className="h-6 w-3/4" />
                                        <Skeleton className="h-4 w-1/2" />
                                        <Skeleton className="h-20 w-full" />
                                        <Skeleton className="h-9 w-full" />
                                    </Card>
                                ))}
                            </div>
                        ) : filteredJobs.length === 0 ? (
                            <Card className="bg-white border-[#E6E2D6] p-16 text-center space-y-3">
                                <Briefcase className="w-12 h-12 mx-auto text-[#A9BEC7]" />
                                <h3 className="text-lg font-heading font-bold text-[#0B2536]">No job openings found</h3>
                                <p className="text-xs text-[#536775] max-w-sm mx-auto">
                                    We couldn&apos;t find any roles matching your search filters. Try adjusting your search query or clear selected filters.
                                </p>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={clearAllFilters}
                                    className="mt-2 text-xs border-[#E6E2D6] text-[#0B3048]"
                                >
                                    Reset Filters
                                </Button>
                            </Card>
                        ) : (
                            <div className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 gap-5' : 'space-y-4'}>
                                {filteredJobs.map((job) => {
                                    const companyName = job.companyName || job.recruiter?.recruiterProfile?.companyName || 'Hirezium Employer'
                                    const workModeLabel =
                                        job.workMode === 'REMOTE' ? 'Remote' : job.workMode === 'HYBRID' ? 'Hybrid' : 'On-site'

                                    return (
                                        <Card
                                            key={job.id}
                                            className="bg-white border border-[#E6E2D6] rounded-2xl shadow-xs hover:border-[#0B3048]/40 transition-all card-hover flex flex-col justify-between overflow-hidden"
                                        >
                                            <CardHeader className="p-6 pb-4">
                                                <div className="flex items-start justify-between gap-3 mb-2">
                                                    <div className="space-y-1">
                                                        <CardTitle className="text-base sm:text-lg font-heading font-bold text-[#0B2536] leading-snug">
                                                            {job.title}
                                                        </CardTitle>
                                                        <p className="text-xs text-[#536775]">
                                                            {companyName}
                                                        </p>
                                                    </div>

                                                    <Badge
                                                        variant="outline"
                                                        className={`text-[10px] font-semibold shrink-0 uppercase tracking-wider ${job.workMode === 'REMOTE'
                                                            ? 'bg-[#B9F12F]/20 text-[#0B3048] border-[#B9F12F]/50'
                                                            : 'bg-[#FAF9F6] text-[#0B3048] border-[#E6E2D6]'
                                                            }`}
                                                    >
                                                        {workModeLabel}
                                                    </Badge>
                                                </div>

                                                {/* Meta Info */}
                                                <div className="space-y-2 pt-2 text-xs text-[#536775]">
                                                    <div className="flex items-center gap-1.5 truncate">
                                                        <MapPin className="w-3.5 h-3.5 text-[#8C877A] shrink-0" />
                                                        <span className="truncate">{job.location || 'Location upon request'}</span>
                                                    </div>

                                                    <div className="flex items-center justify-between text-xs">
                                                        <div className="flex items-center gap-1.5">
                                                            <Briefcase className="w-3.5 h-3.5 text-[#8C877A] shrink-0" />
                                                            <span>{job.jobType ? job.jobType.replace('_', ' ') : 'Full Time'}</span>
                                                        </div>
                                                        {job.salary && (
                                                            <div className="font-bold text-[#0B3048]">
                                                                <span className="text-[#8C877A] text-[10px] font-normal mr-1">CTC</span>
                                                                <span>{job.salary}</span>
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="flex items-center gap-1.5">
                                                        <Clock className="w-3.5 h-3.5 text-[#8C877A] shrink-0" />
                                                        <span>{job.experience || 'Freshers & Experienced'}</span>
                                                    </div>
                                                </div>

                                                {/* Skill Chips */}
                                                {Array.isArray(job.skills) && job.skills.length > 0 && (
                                                    <div className="flex flex-wrap gap-1.5 pt-3">
                                                        {job.skills.slice(0, 3).map((sk: string, i: number) => (
                                                            <span
                                                                key={i}
                                                                className="text-[10px] px-2 py-0.5 rounded-md bg-[#FAF9F6] border border-[#E6E2D6] text-[#0B2536] font-medium"
                                                            >
                                                                {sk}
                                                            </span>
                                                        ))}
                                                        {job.skills.length > 3 && (
                                                            <span className="text-[10px] text-[#8C877A] self-center">
                                                                +{job.skills.length - 3} more
                                                            </span>
                                                        )}
                                                    </div>
                                                )}

                                                {/* Trust Badges */}
                                                <div className="pt-3 border-t border-[#E6E2D6] flex items-center justify-between text-[11px] text-[#536775]">
                                                    <div className="flex items-center gap-1 text-emerald-700 font-medium">
                                                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                                        <span>Verified Opportunity</span>
                                                    </div>
                                                    <span className="text-[10px] text-[#8C877A]">Active Listing</span>
                                                </div>
                                            </CardHeader>

                                            <CardContent className="p-6 pt-0">
                                                <Link href={`/jobs/${job.id}`}>
                                                    <Button className="w-full bg-[#0B3048] hover:bg-[#061A27] text-white font-bold text-xs h-10 rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5">
                                                        <span>View Details &amp; Apply</span>
                                                        <ArrowUpRight className="w-3.5 h-3.5 text-[#B9F12F]" />
                                                    </Button>
                                                </Link>
                                            </CardContent>
                                        </Card>
                                    )
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* Bottom Candidate Registration Banner */}
                <div className="mt-16 bg-[#061D29] border border-white/10 rounded-3xl p-8 md:p-12 text-white relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-96 h-full bg-gradient-to-l from-[#B9F12F]/10 to-transparent pointer-events-none" />

                    <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
                        <div className="space-y-2 text-center md:text-left">
                            <h3 className="text-2xl sm:text-3xl font-heading font-extrabold text-white">
                                Can&apos;t find the right role?
                            </h3>
                            <p className="text-xs sm:text-sm text-[#A9BEC7] max-w-lg">
                                Create your profile and get discovered by top employers hiring on Hirezium.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                            <Link href="/auth/signup">
                                <Button className="bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold px-6 h-11 text-xs rounded-full shadow-md flex items-center gap-1.5">
                                    <span>Create Candidate Account</span>
                                    <ArrowUpRight className="w-3.5 h-3.5" />
                                </Button>
                            </Link>
                            <Link href="/services">
                                <Button variant="outline" className="border-white/20 bg-white/5 hover:bg-white/10 text-white font-semibold px-6 h-11 text-xs rounded-full backdrop-blur-md">
                                    Explore Services
                                </Button>
                            </Link>
                        </div>
                    </div>
                </div>
            </div>

            {/* Global Footer */}
            <Footer />
        </div>
    )
}

export default function JobsPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center text-sm text-[#0B3048]">Loading job listings...</div>}>
            <JobsPageContent />
        </Suspense>
    )
}
