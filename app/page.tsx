'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { Navbar } from '@/components/Navbar'
import { Footer } from '@/components/Footer'
import { Button } from '@/components/ui/button'
import {
    Search,
    MapPin,
    ArrowRight,
    ArrowUpRight,
    Briefcase,
    Radio,
    Video,
    Layers,
    FileSpreadsheet,
    Globe,
    Share2,
    Users,
    Handshake,
    Check,
    ClipboardList,
    Monitor,
    Megaphone,
    FileText,
    Send,
    ExternalLink,
    UserPlus,
    FileCheck,
    MessageSquare,
} from 'lucide-react'

export default function HomePage() {
    const router = useRouter()
    const [searchQuery, setSearchQuery] = useState('')
    const [searchLocation, setSearchLocation] = useState('')
    const [userRole, setUserRole] = useState<string | null>(null)

    // Check client-side authentication for contextual navigation
    useEffect(() => {
        try {
            const stored = localStorage.getItem('user')
            if (stored) {
                const parsed = JSON.parse(stored)
                if (parsed?.role) setUserRole(parsed.role)
            }
        } catch (e) { }
    }, [])

    // Verified Applications Performance Statistics
    const [stats, setStats] = useState({
        totalApplications: 10470,
        yearsGrowth: 3,
        clientPartners: 17,
        yearlyData: [
            { year: 2023, count: 3550, share: 34 },
            { year: 2024, count: 3240, share: 31 },
            { year: 2025, count: 3680, share: 35, peak: true },
        ],
    })

    useEffect(() => {
        // Fetch verified database stats if available
        fetch('/api/analytics/placements/public?includeCompanies=false')
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (data?.yearlyStats && data.yearlyStats.length > 0) {
                    const sorted = [...data.yearlyStats].sort((a: any, b: any) => a.year - b.year)
                    const total = sorted.reduce((sum: number, item: any) => sum + item.totalPlaced, 0)
                    const maxCount = Math.max(...sorted.map((item: any) => item.totalPlaced))
                    const years = data.availableYears?.length || sorted.length
                    const partners = data.totalCompaniesCount || 17

                    const mapped = sorted.map((item: any) => ({
                        year: item.year,
                        count: item.totalPlaced,
                        share: total > 0 ? Math.round((item.totalPlaced / total) * 100) : 33,
                        peak: item.totalPlaced === maxCount,
                    }))

                    setStats({
                        totalApplications: total,
                        yearsGrowth: years,
                        clientPartners: partners,
                        yearlyData: mapped,
                    })
                }
            })
            .catch(() => {
                // Graceful fallback to verified statistics
            })
    }, [])

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault()
        const params = new URLSearchParams()
        if (searchQuery.trim()) params.append('search', searchQuery.trim())
        if (searchLocation.trim()) params.append('location', searchLocation.trim())
        router.push(`/jobs${params.toString() ? `?${params.toString()}` : ''}`)
    }

    return (
        <div className="min-h-screen bg-[#FAF9F6] flex flex-col font-sans">
            {/* Cinematic Hero Section with Controlled Visual Layers */}
            <section className="home-hero min-h-[680px] lg:min-h-[740px] xl:min-h-[780px] flex flex-col justify-between text-white relative">
                {/* Layer 2: Full-Width Atmospheric Mountain Landscape across bottom of hero */}
                <div className="hero-landscape-layer" />
                <div className="hero-bottom-blend" />

                {/* Floating Glass Navigation Header */}
                <Navbar />

                {/* Main Hero Content Area (Max width 1440px with responsive 5-6% horizontal padding) */}
                <div className="w-full mx-auto px-4 sm:px-6 md:px-8 lg:px-0 lg:w-[84%] relative z-10 flex-1 flex flex-col justify-center my-4 md:my-6">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 xl:gap-12 items-center">
                        {/* Left Column: Text Copy & CTA Buttons (55% width) */}
                        <div className="lg:col-span-7 xl:col-span-7 min-w-0 w-full space-y-6 lg:space-y-4 text-left max-w-2xl sm:max-w-3xl lg:max-w-[36vw] relative z-10 lg:-translate-y-10">
                            {/* Eyebrow Pill Badge */}
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/15 backdrop-blur-md">
                                <span className="w-2 h-2 rounded-full bg-[#B9F12F] animate-pulse" />
                                <span className="text-[10px] sm:text-[11px] font-bold tracking-widest text-[#B9F12F] uppercase">
                                    Digital Recruitment &amp; Job Advertising Platform
                                </span>
                            </div>

                            {/* Main Heading — Exactly 2 lines on desktop (48–60px, line-height 1.08) */}
                            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-[clamp(2.75rem,3.4vw,3.65rem)] font-heading font-extrabold tracking-tight leading-[1.08] text-white">
                                Connecting Talent <br />
                                <span className="text-[#B9F12F]">
                                    Creating Opportunities
                                </span>
                            </h1>

                            {/* Description (16–18px, line-height ~1.55) */}
                            <p className="text-sm sm:text-base lg:text-[17px] text-[#A9BEC7] leading-[1.55] max-w-xl lg:max-w-[min(28vw,480px)]">
                                Discover career opportunities, apply for jobs,
                                and take the next step in your professional journey.
                                Hirezium connects aspiring talent with employers
                                through a modern digital recruitment platform.
                            </p>

                            {/* Desktop Action Buttons */}
                            <div className="hidden sm:flex flex-wrap items-center gap-3.5 pt-1 lg:pt-2">
                                <Link href="/hire-talent">
                                    <Button
                                        size="lg"
                                        className="bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold px-7 h-11 text-xs sm:text-sm rounded-full shadow-lg shadow-lime/20 transition-all hover:-translate-y-0.5 flex items-center gap-2"
                                    >
                                        <span>Hire Talent</span>
                                        <ArrowUpRight className="w-4 h-4" />
                                    </Button>
                                </Link>

                                <Link href="/jobs">
                                    <Button
                                        size="lg"
                                        variant="outline"
                                        className="bg-white/5 hover:bg-white/10 text-white border-white/20 px-7 h-11 text-xs sm:text-sm font-semibold rounded-full transition-all hover:-translate-y-0.5 flex items-center gap-2 backdrop-blur-md"
                                    >
                                        <Briefcase className="w-4 h-4 text-[#B9F12F]" />
                                        <span>Find Jobs</span>
                                    </Button>
                                </Link>
                            </div>

                            {/* Mobile-Only Action Buttons (Equal width 2-column grid, 44-48px height) */}
                            <div className="grid grid-cols-2 gap-3 w-full sm:hidden pt-1">
                                <Link href="/hire-talent" className="w-full">
                                    <Button
                                        className="w-full bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold h-12 text-xs rounded-full shadow-md flex items-center justify-center gap-1.5"
                                    >
                                        <span>Hire Talent</span>
                                        <ArrowUpRight className="w-4 h-4" />
                                    </Button>
                                </Link>

                                <Link href="/jobs" className="w-full">
                                    <Button
                                        variant="outline"
                                        className="w-full bg-white/5 hover:bg-white/10 text-white border-white/20 h-12 text-xs font-semibold rounded-full flex items-center justify-center gap-1.5 backdrop-blur-md"
                                    >
                                        <Briefcase className="w-4 h-4 text-[#B9F12F]" />
                                        <span>Find Jobs</span>
                                    </Button>
                                </Link>
                            </div>

                            {/* Mobile-Only Search Bar (Stacked inputs 44-48px, 48px search button, positioned directly below buttons) */}
                            <div className="block lg:hidden pt-2 w-full max-w-[480px] mx-auto">
                                <form
                                    onSubmit={handleSearch}
                                    className="glass-search-bar rounded-2xl p-3 space-y-2.5 text-left w-full"
                                >
                                    <div className="flex items-center px-3.5 h-11 bg-white/5 rounded-xl border border-white/10">
                                        <Search className="text-[#B9F12F] mr-2.5 w-4 h-4 shrink-0" />
                                        <input
                                            type="text"
                                            placeholder="Job title or keyword"
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            className="w-full outline-none text-white text-xs placeholder:text-[#A9BEC7]/80 bg-transparent font-medium"
                                        />
                                    </div>

                                    <div className="flex items-center px-3.5 h-11 bg-white/5 rounded-xl border border-white/10">
                                        <MapPin className="text-[#B9F12F] mr-2.5 w-4 h-4 shrink-0" />
                                        <input
                                            type="text"
                                            placeholder="City or location"
                                            value={searchLocation}
                                            onChange={(e) => setSearchLocation(e.target.value)}
                                            className="w-full outline-none text-white text-xs placeholder:text-[#A9BEC7]/80 bg-transparent font-medium"
                                        />
                                    </div>

                                    <Button
                                        type="submit"
                                        className="w-full bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold h-12 text-xs sm:text-sm rounded-xl shadow-md flex items-center justify-center gap-1.5 transition-all"
                                    >
                                        <span>Search Jobs</span>
                                        <ArrowUpRight className="w-4 h-4" />
                                    </Button>
                                </form>
                            </div>
                        </div>
                    </div>

                    {/* Mobile View: Full-Width Isolated Globe Artwork + 4 Feature Badges (Rendered below Search Form - Section 09 & 11) */}
                    <div className="block lg:hidden mt-2 text-center space-y-3">
                        {/* Full-width seamlessly integrated illustration (100% available width, max 460px) */}
                        <div className="relative w-full max-w-[460px] mx-auto my-2 flex items-center justify-center">
                            <img
                                src="/assets/homepage/hero-globe-isolated.webp"
                                alt="Hirezium 3D Digital Recruitment Globe"
                                width={1774}
                                height={887}
                                className="w-full h-auto block object-contain pointer-events-none drop-shadow-lg"
                                loading="eager"
                                decoding="sync"
                            />
                        </div>

                        {/* 4 Feature Badges in balanced 2x2 Grid directly below artwork (Section 11) */}
                        <div className="grid grid-cols-2 gap-2 max-w-[460px] mx-auto w-full pt-1">
                            <div className="flex items-center justify-center gap-1.5 bg-[#0B3048]/85 border border-white/15 px-3 py-2 rounded-full backdrop-blur-md text-xs font-semibold text-white shadow-xs">
                                <Radio className="w-3.5 h-3.5 text-[#B9F12F] shrink-0" />
                                <span className="truncate">Multi-Channel</span>
                            </div>
                            <div className="flex items-center justify-center gap-1.5 bg-[#0B3048]/85 border border-white/15 px-3 py-2 rounded-full backdrop-blur-md text-xs font-semibold text-white shadow-xs">
                                <Video className="w-3.5 h-3.5 text-[#B9F12F] shrink-0" />
                                <span className="truncate">Job Reels</span>
                            </div>
                            <div className="flex items-center justify-center gap-1.5 bg-[#0B3048]/85 border border-white/15 px-3 py-2 rounded-full backdrop-blur-md text-xs font-semibold text-white shadow-xs">
                                <Layers className="w-3.5 h-3.5 text-[#B9F12F] shrink-0" />
                                <span className="truncate">Job Portal</span>
                            </div>
                            <div className="flex items-center justify-center gap-1.5 bg-[#0B3048]/85 border border-white/15 px-3 py-2 rounded-full backdrop-blur-md text-xs font-semibold text-white shadow-xs">
                                <FileSpreadsheet className="w-3.5 h-3.5 text-[#B9F12F] shrink-0" />
                                <span className="truncate">Reports</span>
                            </div>
                        </div>
                    </div>

                    {/* Desktop-Only Centered Capsule Search Bar (width ~70-75%, max 940px, height 64px) */}
                    <div className="hidden lg:block w-full max-w-[940px] mx-auto mt-6 xl:mt-8 lg:translate-y-8 xl:translate-y-12 z-20">
                        <form
                            onSubmit={handleSearch}
                            className="glass-search-bar rounded-full px-3 py-2 h-[64px] flex items-center gap-2 w-full shadow-2xl"
                        >
                            <div className="flex-1 flex items-center px-4 py-1.5">
                                <Search className="text-[#B9F12F] mr-3 w-4 h-4 shrink-0" />
                                <input
                                    type="text"
                                    placeholder="Job title, skill, or keyword"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full outline-none text-white text-xs sm:text-sm placeholder:text-[#A9BEC7]/80 bg-transparent font-medium"
                                />
                            </div>

                            <div className="w-px h-7 bg-white/20" />

                            <div className="flex-1 flex items-center px-4 py-1.5">
                                <MapPin className="text-[#B9F12F] mr-3 w-4 h-4 shrink-0" />
                                <input
                                    type="text"
                                    placeholder="City or location"
                                    value={searchLocation}
                                    onChange={(e) => setSearchLocation(e.target.value)}
                                    className="w-full outline-none text-white text-xs sm:text-sm placeholder:text-[#A9BEC7]/80 bg-transparent font-medium"
                                />
                            </div>

                            <Button
                                type="submit"
                                className="bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold px-8 h-11 text-xs sm:text-sm rounded-full transition-all shadow-md shrink-0 flex items-center justify-center gap-1.5"
                            >
                                <span>Search Jobs</span>
                                <ArrowUpRight className="w-4 h-4" />
                            </Button>
                        </form>
                    </div>
                </div>
            </section>

            {/* Section 02: NEW Five-Step Candidate Journey (Candidate-First Career Discovery) */}
            <section id="candidate-journey" className="py-14 sm:py-16 md:py-20 bg-[#FAF9F6] border-b border-[#E6E2D6]">
                <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
                    <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-12 space-y-2">
                        <span className="inline-block px-3.5 py-1 rounded-full bg-[#B9F12F]/20 text-[#0B3048] text-[11px] font-bold uppercase tracking-wider font-mono">
                            Your Career Journey
                        </span>
                        <h2 className="text-2xl sm:text-3xl md:text-4xl font-heading font-extrabold text-[#0B2536] tracking-tight">
                            Discover Opportunities. Build Your Career.
                        </h2>
                        <p className="text-xs sm:text-sm text-[#536775] leading-relaxed max-w-xl mx-auto">
                            From discovering the right job opportunities to starting your next career, Hirezium simplifies your job search journey.
                        </p>
                    </div>

                    {/* Responsive 5-Card Candidate Journey Grid (1 col <640px, 2 col 640-1023px, 3 col 1024-1279px, 5 col >=1280px) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
                        {[
                            {
                                title: 'Discover Opportunities',
                                desc: 'Explore job openings that match your skills, interests and preferred location.',
                                actionText: 'Explore Jobs',
                                href: '/jobs',
                                icon: Search,
                                headerGradient: 'from-[#E6F7ED] via-[#F4FDF7] to-transparent',
                                iconBg: 'bg-[#0B3048]',
                                iconColor: 'text-[#B9F12F]',
                                actionColor: 'text-[#0B3048] hover:text-[#061A27]',
                            },
                            {
                                title: 'Create Your Profile',
                                desc: 'Register on Hirezium and add your professional details and resume.',
                                actionText: 'Create Profile',
                                href: userRole === 'CANDIDATE' ? '/candidate/profile' : '/auth/signup',
                                icon: UserPlus,
                                headerGradient: 'from-[#FDEEF4] via-[#FFF7FA] to-transparent',
                                iconBg: 'bg-[#FCE4EC]',
                                iconColor: 'text-[#D81B60]',
                                actionColor: 'text-[#D81B60] hover:text-[#AD1457]',
                            },
                            {
                                title: 'Apply for Jobs',
                                desc: 'Explore job requirements and submit applications for suitable opportunities.',
                                actionText: 'Apply for Jobs',
                                href: '/jobs',
                                icon: FileCheck,
                                headerGradient: 'from-[#FEECEC] via-[#FFF7F7] to-transparent',
                                iconBg: 'bg-[#FFEBEE]',
                                iconColor: 'text-[#E53935]',
                                actionColor: 'text-[#E53935] hover:text-[#C62828]',
                            },
                            {
                                title: 'Attend Interviews',
                                desc: 'Connect with hiring teams and attend interviews if shortlisted.',
                                actionText: 'Learn More',
                                href: '/about',
                                icon: MessageSquare,
                                headerGradient: 'from-[#E3F2FD] via-[#F1F8FE] to-transparent',
                                iconBg: 'bg-[#E1F5FE]',
                                iconColor: 'text-[#0288D1]',
                                actionColor: 'text-[#0288D1] hover:text-[#0277BD]',
                            },
                            {
                                title: 'Get Hired',
                                desc: 'Receive a job offer if selected and begin your next career journey.',
                                actionText: 'Find Opportunities',
                                href: '/jobs',
                                icon: Briefcase,
                                headerGradient: 'from-[#F0FBE5] via-[#F8FDF4] to-transparent',
                                iconBg: 'bg-[#DCFCE7]',
                                iconColor: 'text-[#16A34A]',
                                actionColor: 'text-[#16A34A] hover:text-[#15803D]',
                            },
                        ].map((step, idx) => (
                            <div
                                key={idx}
                                className="relative overflow-hidden bg-white border border-[#DDDCD5] rounded-2xl p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group h-full"
                            >
                                {/* Soft Pastel Gradient Header Background */}
                                <div className={`absolute top-0 left-0 right-0 h-24 opacity-75 pointer-events-none bg-gradient-to-b ${step.headerGradient} rounded-t-2xl`} />

                                <div className="space-y-2 relative z-10 flex-1 flex flex-col">
                                    {/* Top-Left Icon Container */}
                                    <div className={`w-12 h-12 rounded-xl ${step.iconBg} flex items-center justify-center shadow-xs mb-3.5 shrink-0`}>
                                        <step.icon className={`w-6 h-6 ${step.iconColor}`} />
                                    </div>

                                    {/* Left-Aligned Title */}
                                    <h3 className="text-base sm:text-[17px] font-heading font-bold text-[#0B2536] tracking-tight">
                                        {step.title}
                                    </h3>

                                    {/* Left-Aligned Description */}
                                    <p className="text-xs sm:text-[13px] text-[#536775] leading-[1.6]">
                                        {step.desc}
                                    </p>
                                </div>

                                {/* Bottom-Aligned Action Link with Margin-Top Auto */}
                                <Link
                                    href={step.href}
                                    className={`mt-auto pt-4 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold ${step.actionColor} relative z-10 transition-colors group-hover:underline`}
                                >
                                    <span>{step.actionText}</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Section 03: Proven Track Record (Performance Statistics & Annual Application Volume) */}
            <section id="proven-track-record" className="py-14 sm:py-16 bg-white border-b border-[#E6E2D6]">
                <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
                    <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
                        <span className="inline-block px-3.5 py-1 rounded-full bg-[#0B3048]/10 text-[#0B3048] text-[11px] font-bold uppercase tracking-wider font-mono">
                            Proven Track Record
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B2536]">
                            Candidate Applications Delivered Across Hiring Campaigns
                        </h2>
                        <p className="text-xs sm:text-sm text-[#536775] leading-relaxed">
                            Track record of generating candidate applications through targeted digital recruitment advertising and multi-channel campaigns.
                        </p>
                    </div>

                    <div className="space-y-6 max-w-5xl mx-auto">
                        {/* Top 3 Stat Badges */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
                            <div className="bg-[#FAF9F6] border border-[#DDDCD5] rounded-2xl p-4 text-center shadow-xs">
                                <p className="text-3xl sm:text-4xl font-heading font-extrabold text-[#0B3048]">
                                    {stats.totalApplications.toLocaleString()}+
                                </p>
                                <p className="text-xs font-bold text-[#0B2536] mt-0.5">Applications Delivered</p>
                                <p className="text-[11px] text-[#536775]">Cumulative applicant responses</p>
                            </div>
                            <div className="bg-[#FAF9F6] border border-[#DDDCD5] rounded-2xl p-4 text-center shadow-xs">
                                <p className="text-3xl sm:text-4xl font-heading font-extrabold text-[#0B3048]">
                                    {stats.yearsGrowth}+ Years
                                </p>
                                <p className="text-xs font-bold text-[#0B2536] mt-0.5">Industry Experience</p>
                                <p className="text-[11px] text-[#536775]">Dedicated marketing support</p>
                            </div>
                            <div className="bg-[#FAF9F6] border border-[#DDDCD5] rounded-2xl p-4 text-center shadow-xs">
                                <p className="text-3xl sm:text-4xl font-heading font-extrabold text-[#0B3048]">
                                    {stats.clientPartners}+
                                </p>
                                <p className="text-xs font-bold text-[#0B2536] mt-0.5">Client Partners</p>
                                <p className="text-[11px] text-[#536775]">Employers &amp; agencies served</p>
                            </div>
                        </div>

                        {/* 2-Column Comparison Layout: Year-by-Year SVG Bar Chart & Annual Breakdown */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                            {/* Left Card: Year-by-Year SVG Bar Chart */}
                            <div className="bg-[#FAF9F6] border border-[#DDDCD5] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <h3 className="text-base font-heading font-bold text-[#0B2536]">
                                            Year-by-Year Applications Overview
                                        </h3>
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#B9F12F]/20 text-[#0B3048] font-mono uppercase">
                                            Annual Trends
                                        </span>
                                    </div>
                                    <p className="text-xs text-[#536775] mb-2">
                                        Total candidate responses generated through active hiring campaigns.
                                    </p>
                                </div>

                                {/* Custom SVG Bar Chart with Neon Lime 2025 Peak and Deep Midnight Teal */}
                                <div className="w-full pt-0 pb-1">
                                    <svg viewBox="0 0 420 220" className="w-full h-52 overflow-visible">
                                        {/* Y-Axis dashed gridlines and labels */}
                                        <line x1="36" y1="20" x2="410" y2="20" stroke="#E2E8F0" strokeDasharray="3 3" />
                                        <text x="10" y="24" fontSize="10" fill="#8C877A" fontWeight="600">4K</text>

                                        <line x1="36" y1="65" x2="410" y2="65" stroke="#E2E8F0" strokeDasharray="3 3" />
                                        <text x="10" y="69" fontSize="10" fill="#8C877A" fontWeight="600">3K</text>

                                        <line x1="36" y1="110" x2="410" y2="110" stroke="#E2E8F0" strokeDasharray="3 3" />
                                        <text x="10" y="114" fontSize="10" fill="#8C877A" fontWeight="600">2K</text>

                                        <line x1="36" y1="155" x2="410" y2="155" stroke="#E2E8F0" strokeDasharray="3 3" />
                                        <text x="10" y="159" fontSize="10" fill="#8C877A" fontWeight="600">1K</text>

                                        <line x1="36" y1="190" x2="410" y2="190" stroke="#CBD5E1" strokeWidth="1.5" />
                                        <text x="20" y="194" fontSize="10" fill="#8C877A" fontWeight="600">0</text>

                                        {/* Bar 1: 2023 - 3,550 Applications */}
                                        <g className="cursor-pointer transition-transform hover:opacity-90">
                                            <rect x="75" y="38" width="64" height="152" rx="6" fill="#0B3048" />
                                            <text x="107" y="28" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0B3048">
                                                3,550
                                            </text>
                                            <text x="107" y="208" textAnchor="middle" fontSize="11" fontWeight="700" fill="#536775">
                                                2023
                                            </text>
                                        </g>

                                        {/* Bar 2: 2024 - 3,240 Applications */}
                                        <g className="cursor-pointer transition-transform hover:opacity-90">
                                            <rect x="180" y="52" width="64" height="138" rx="6" fill="#104B59" />
                                            <text x="212" y="42" textAnchor="middle" fontSize="12" fontWeight="800" fill="#104B59">
                                                3,240
                                            </text>
                                            <text x="212" y="208" textAnchor="middle" fontSize="11" fontWeight="700" fill="#536775">
                                                2024
                                            </text>
                                        </g>

                                        {/* Bar 3: 2025 - 3,680 Applications (Vibrant Neon Lime Peak) */}
                                        <g className="cursor-pointer transition-transform hover:opacity-90">
                                            <rect x="285" y="32" width="64" height="158" rx="6" fill="#B9F12F" stroke="#9ED818" strokeWidth="1" />
                                            <text x="317" y="22" textAnchor="middle" fontSize="12" fontWeight="800" fill="#0B3048">
                                                3,680
                                            </text>
                                            <text x="317" y="208" textAnchor="middle" fontSize="11" fontWeight="800" fill="#0B3048">
                                                2025
                                            </text>
                                        </g>
                                    </svg>
                                </div>
                            </div>

                            {/* Right Card: Annual Application Volume Breakdown */}
                            <div className="bg-[#FAF9F6] border border-[#DDDCD5] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col justify-between">
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <h3 className="text-base font-heading font-bold text-[#0B2536]">
                                            Annual Application Volume
                                        </h3>
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#0B3048]/10 text-[#0B3048] font-mono">
                                            Verified Records
                                        </span>
                                    </div>
                                    <p className="text-xs text-[#536775] mb-4">
                                        Consistent candidate application numbers year after year.
                                    </p>
                                </div>

                                <div className="space-y-4">
                                    {stats.yearlyData.map((d) => (
                                        <div key={d.year} className="space-y-1.5">
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="font-bold text-[#0B2536] flex items-center gap-1.5">
                                                    Year {d.year}
                                                    {d.peak && (
                                                        <span className="text-[9px] bg-[#B9F12F] text-[#0B3048] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider font-mono">
                                                            Current Peak
                                                        </span>
                                                    )}
                                                </span>
                                                <span className="font-bold text-[#0B3048]">
                                                    {d.count.toLocaleString()} Applications
                                                </span>
                                            </div>
                                            <div className="h-2 w-full bg-[#E5E3DC] rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all duration-500 ${d.peak ? 'bg-[#B9F12F]' : d.year === 2023 ? 'bg-[#0B3048]' : 'bg-[#104B59]'}`}
                                                    style={{ width: `${d.share * 2.6}%` }}
                                                />
                                            </div>
                                            <div className="flex justify-between text-[10px] text-[#536775]">
                                                <span>Share of total: {d.share}%</span>
                                                <span>Campaign volume</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="mt-4 pt-3 border-t border-[#DDDCD5] flex items-start gap-2">
                                    <div className="w-4 h-4 rounded-full bg-[#B9F12F]/20 text-[#0B3048] flex items-center justify-center shrink-0 mt-0.5">
                                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                                    </div>
                                    <p className="text-[11px] text-[#536775] leading-relaxed">
                                        <strong className="text-[#0B2536]">Avg. 3,490 Candidate Applications Delivered Per Year:</strong> Our multi-channel recruitment advertising on Instagram, YouTube and LinkedIn continually reaches motivated candidates to fulfill hiring targets.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Section 04: Multi-Platform Reach — Our Advertising Channels */}
            <section className="py-14 sm:py-16 bg-[#FAF9F6] border-b border-[#E6E2D6]">
                <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
                    <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
                        <span className="inline-block px-3.5 py-1 rounded-full bg-[#0B3048]/10 text-[#0B3048] text-[11px] font-bold uppercase tracking-wider font-mono">
                            Multi-Platform Reach
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B2536]">
                            Our Advertising Channels
                        </h2>
                        <p className="text-xs sm:text-sm text-[#536775] leading-relaxed">
                            We leverage a targeted combination of our proprietary job portal and high-engagement social media platforms to maximize job visibility.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {/* 1. Hirezium Portal (Teal/Mint Wave) */}
                        <div className="relative overflow-hidden bg-white border border-[#DDDCD5] rounded-2xl p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
                            <div className="absolute top-0 left-0 right-0 h-20 opacity-30 pointer-events-none bg-gradient-to-br from-[#247B83]/30 via-[#B9F12F]/20 to-transparent rounded-t-2xl" />
                            <div className="space-y-3 relative z-10">
                                <div className="w-11 h-11 rounded-xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center shadow-xs">
                                    <Globe className="w-5 h-5" />
                                </div>
                                <h3 className="text-base font-bold text-[#0B2536]">Hirezium Job Portal</h3>
                                <p className="text-xs text-[#536775] leading-relaxed">
                                    A dedicated job listing where candidates can review job requirements, eligibility criteria and apply directly.
                                </p>
                            </div>
                            <Link href="/jobs" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B3048] hover:text-[#061A27] mt-5 relative z-10">
                                <span>Explore channel</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>

                        {/* 2. Instagram (Pink/Lavender Wave) */}
                        <div className="relative overflow-hidden bg-white border border-[#DDDCD5] rounded-2xl p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
                            <div className="absolute top-0 left-0 right-0 h-20 opacity-25 pointer-events-none bg-gradient-to-br from-[#E1306C]/30 via-[#C13584]/20 to-transparent rounded-t-2xl" />
                            <div className="space-y-3 relative z-10">
                                <div className="w-11 h-11 rounded-xl bg-[#E1306C]/10 text-[#E1306C] flex items-center justify-center shadow-xs">
                                    <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                                        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                                    </svg>
                                </div>
                                <h3 className="text-base font-bold text-[#0B2536]">Instagram</h3>
                                <p className="text-xs text-[#536775] leading-relaxed">
                                    Job-focused reels and promotional content designed to reach active and potential job seekers across Instagram feeds.
                                </p>
                            </div>
                            <a
                                href="https://www.instagram.com/hirezium?igsh=aW95Z2p0NDFqaDRv"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E1306C] hover:opacity-80 mt-5 relative z-10"
                            >
                                <span>Explore channel</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                        </div>

                        {/* 3. YouTube (Warm Red Wave) */}
                        <div className="relative overflow-hidden bg-white border border-[#DDDCD5] rounded-2xl p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
                            <div className="absolute top-0 left-0 right-0 h-20 opacity-25 pointer-events-none bg-gradient-to-br from-[#FF0000]/30 via-[#CC0000]/20 to-transparent rounded-t-2xl" />
                            <div className="space-y-3 relative z-10">
                                <div className="w-11 h-11 rounded-xl bg-[#FF0000]/10 text-[#FF0000] flex items-center justify-center shadow-xs">
                                    <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                                        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                                    </svg>
                                </div>
                                <h3 className="text-base font-bold text-[#0B2536]">YouTube</h3>
                                <p className="text-xs text-[#536775] leading-relaxed">
                                    Job-related videos and Shorts that increase awareness and engagement for available career opportunities.
                                </p>
                            </div>
                            <a
                                href="https://youtube.com/@hirezium?si=4S8Gza6YAvI3SgIu"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF0000] hover:opacity-80 mt-5 relative z-10"
                            >
                                <span>Explore channel</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                        </div>

                        {/* 4. LinkedIn (Powder Blue Wave) */}
                        <div className="relative overflow-hidden bg-white border border-[#DDDCD5] rounded-2xl p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
                            <div className="absolute top-0 left-0 right-0 h-20 opacity-25 pointer-events-none bg-gradient-to-br from-[#0077B5]/30 via-[#005582]/20 to-transparent rounded-t-2xl" />
                            <div className="space-y-3 relative z-10">
                                <div className="w-11 h-11 rounded-xl bg-[#0077B5]/10 text-[#0077B5] flex items-center justify-center shadow-xs">
                                    <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                                        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
                                    </svg>
                                </div>
                                <h3 className="text-base font-bold text-[#0B2536]">LinkedIn</h3>
                                <p className="text-xs text-[#536775] leading-relaxed">
                                    Professional job promotions designed to reach working professionals and relevant job-seeking audiences.
                                </p>
                            </div>
                            <a
                                href="https://www.linkedin.com/in/veeresh-voweldas-711945267"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0077B5] hover:opacity-80 mt-5 relative z-10"
                            >
                                <span>Explore channel</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                        </div>
                    </div>
                </div>
            </section>

            {/* Section 05: Simple & Transparent Process — How Hirezium Works */}
            <section id="how-hirezium-works" className="py-14 sm:py-16 bg-white border-b border-[#E6E2D6]">
                <div className="container mx-auto px-4 sm:px-6 max-w-7xl">
                    <div className="text-center max-w-2xl mx-auto mb-12 space-y-2">
                        <span className="inline-block px-3.5 py-1 rounded-full bg-[#B9F12F]/20 text-[#0B3048] text-[11px] font-bold uppercase tracking-wider font-mono">
                            Simple &amp; Transparent Process
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B2536]">
                            How Hirezium Works
                        </h2>
                        <p className="text-xs sm:text-sm text-[#536775] leading-relaxed">
                            A straightforward 6-step process from sharing your hiring requirements to receiving organized applicant data.
                        </p>
                    </div>

                    {/* Step Cards with Dashed Connectors */}
                    <div className="relative">
                        {/* Desktop Connecting Line centered vertically in middle of cards, stopping before the last card */}
                        <div className="hidden lg:block absolute top-1/2 -translate-y-1/2 left-[8.33%] right-[16.66%] border-t-2 border-dashed border-[#DDDCD5] z-0" />

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 relative z-10">
                            {[
                                {
                                    num: '01',
                                    title: 'Share Requirements',
                                    desc: 'Employers or HRs share job descriptions, eligibility criteria and details with Hirezium.',
                                    icon: ClipboardList,
                                    highlight: false,
                                },
                                {
                                    num: '02',
                                    title: 'Publish on Portal',
                                    desc: 'Hirezium creates a dedicated job listing on its portal with full details and direct application capability.',
                                    icon: Monitor,
                                    highlight: false,
                                },
                                {
                                    num: '03',
                                    title: 'Promote on Social Media',
                                    desc: 'We create and promote recruitment reels, videos and posts across Instagram, YouTube and LinkedIn.',
                                    icon: Megaphone,
                                    highlight: false,
                                },
                                {
                                    num: '04',
                                    title: 'Attract Candidates',
                                    desc: 'Active and passive job seekers discover the opening through promotional content and visit the job listing.',
                                    icon: Users,
                                    highlight: false,
                                },
                                {
                                    num: '05',
                                    title: 'Collect Applications',
                                    desc: 'Interested candidates apply directly on the Hirezium platform, submitting details and resumes.',
                                    icon: FileText,
                                    highlight: false,
                                },
                                {
                                    num: '06',
                                    title: 'Deliver Data to You',
                                    desc: 'The applicant data is securely delivered to your recruitment team to manage interviews and hiring independently.',
                                    icon: Send,
                                    highlight: true,
                                },
                            ].map((step) => (
                                <div
                                    key={step.num}
                                    className={`relative rounded-xl p-4 sm:p-5 flex flex-col justify-between transition-all hover:-translate-y-1 ${step.highlight
                                        ? 'bg-[#F5FCD7] border-2 border-[#B9F12F] shadow-sm'
                                        : 'bg-[#FAF9F6] border border-[#DDDCD5] shadow-xs'
                                        }`}
                                >
                                    <div className="space-y-3">
                                        {/* Step Circle Badge */}
                                        <div className="flex items-center justify-between">
                                            <div className="w-8 h-8 rounded-full bg-[#B9F12F] text-[#0B3048] font-bold text-xs flex items-center justify-center font-mono shadow-xs">
                                                {step.num}
                                            </div>
                                            <div className={`p-1.5 rounded-lg ${step.highlight ? 'bg-[#0B3048] text-[#B9F12F]' : 'bg-white text-[#0B3048] border border-[#DDDCD5]'}`}>
                                                <step.icon className="w-4 h-4" />
                                            </div>
                                        </div>

                                        <h3 className="text-xs sm:text-sm font-bold text-[#0B2536] leading-snug">
                                            {step.title}
                                        </h3>
                                        <p className="text-[11px] text-[#536775] leading-relaxed">
                                            {step.desc}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* Section 06: Final CTA Banner with cta-background.webp */}
            <section className="home-cta text-white py-16 sm:py-20 border-t border-white/10 relative">
                {/* Subtle Ambient Vignette */}
                <div className="absolute inset-0 bg-[#061D29]/40 pointer-events-none" />

                <div className="container mx-auto px-4 sm:px-6 relative z-10 max-w-4xl text-center space-y-5">
                    <span className="inline-block px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold font-mono text-[#B9F12F] uppercase tracking-wider backdrop-blur-md">
                        Get Started
                    </span>
                    <h2 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-extrabold tracking-tight text-white max-w-2xl mx-auto leading-tight">
                        Have Job Openings? <br />
                        <span className="text-[#B9F12F]">Let&apos;s Get Them Noticed.</span>
                    </h2>
                    <p className="text-xs sm:text-sm text-[#A9BEC7] max-w-xl mx-auto leading-relaxed">
                        Share your hiring requirements with Hirezium and let us help you reach potential candidates through our job portal and digital advertising channels.
                    </p>

                    <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
                        <Link href="/hire-talent">
                            <Button
                                size="lg"
                                className="bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold px-8 h-11 text-xs sm:text-sm rounded-full shadow-lg shadow-lime/20 transition-all hover:-translate-y-0.5 flex items-center gap-2"
                            >
                                <span>Submit Your Hiring Requirements</span>
                                <ArrowUpRight className="w-4 h-4" />
                            </Button>
                        </Link>
                        <Link href="/services">
                            <Button
                                size="lg"
                                variant="outline"
                                className="bg-white/5 hover:bg-white/10 text-white border-white/20 px-8 h-11 text-xs sm:text-sm font-semibold rounded-full transition-all hover:-translate-y-0.5 backdrop-blur-md"
                            >
                                Explore Services
                            </Button>
                        </Link>
                    </div>
                </div>
            </section>

            {/* Global Footer */}
            <Footer />
        </div>
    )
}
