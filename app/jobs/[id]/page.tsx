'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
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
    ArrowLeft,
    CheckCircle2,
    Calendar,
    Zap,
    ShieldCheck,
    Bookmark,
    ArrowUpRight,
    Users,
    Building2,
    Sparkles,
    FileText,
    HelpCircle,
    ArrowRight
} from 'lucide-react'
import EnhancedApplicationModal from '@/components/EnhancedApplicationModal'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export default function JobDetailsPage() {
    const params = useParams()
    const router = useRouter()
    const [job, setJob] = useState<any>(null)
    const [similarJobs, setSimilarJobs] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [isAuthenticated, setIsAuthenticated] = useState(false)
    const [userRole, setUserRole] = useState<string | null>(null)
    const [showApplyModal, setShowApplyModal] = useState(false)
    const [applying, setApplying] = useState(false)
    const [applied, setApplied] = useState(false)
    const [existingApplication, setExistingApplication] = useState<any>(null)
    const [profile, setProfile] = useState<any>(null)
    const [saved, setSaved] = useState(false)

    useEffect(() => {
        checkAuth()
        fetchJob()
        fetchSimilarJobs()
    }, [params.id])

    useEffect(() => {
        if (isAuthenticated && userRole === 'CANDIDATE' && job) {
            checkExistingApplication()
            fetchProfile()
        }
    }, [isAuthenticated, userRole, job])

    const checkAuth = () => {
        const token = localStorage.getItem('token')
        const userStr = localStorage.getItem('user')

        if (token && userStr) {
            try {
                const user = JSON.parse(userStr)
                setIsAuthenticated(true)
                setUserRole(user.role)
            } catch (error) {
                setIsAuthenticated(false)
                setUserRole(null)
            }
        } else {
            setIsAuthenticated(false)
            setUserRole(null)
        }
    }

    const fetchJob = async () => {
        try {
            const res = await fetch(`/api/jobs/${params.id}`)
            if (!res.ok) throw new Error('Job not found')
            const data = await res.json()
            setJob(data)
        } catch (error) {
            console.error('Failed to fetch job:', error)
        } finally {
            setLoading(false)
        }
    }

    const fetchSimilarJobs = async () => {
        try {
            const res = await fetch('/api/jobs?limit=4')
            const data = await res.json()
            const others = (data.jobs || []).filter((j: any) => j.id !== params.id).slice(0, 3)
            setSimilarJobs(others)
        } catch (error) {
            console.error('Failed to fetch similar jobs:', error)
        }
    }

    const checkExistingApplication = async () => {
        try {
            const token = localStorage.getItem('token')
            const res = await fetch(`/api/applications?jobId=${params.id}`, {
                headers: { Authorization: `Bearer ${token}` },
            })
            const data = await res.json()
            if (data.applications && data.applications.length > 0) {
                setExistingApplication(data.applications[0])
                setApplied(true)
            }
        } catch (error) {
            console.error('Failed to check application:', error)
        }
    }

    const fetchProfile = async () => {
        try {
            const token = localStorage.getItem('token')
            const res = await fetch('/api/auth/me', {
                headers: { Authorization: `Bearer ${token}` },
            })
            const data = await res.json()
            if (data?.user?.profile) {
                setProfile(data.user.profile)
            }
        } catch (error) {
            console.error('Failed to fetch profile:', error)
        }
    }

    const handleApplyClick = () => {
        if (!isAuthenticated) {
            router.push(`/auth/login?redirect=/jobs/${params.id}`)
            return
        }
        setShowApplyModal(true)
    }

    const handleSubmitApplication = async (data: {
        coverLetter: string
        resumeUrl: string
        resumePublicId: string
        consentGiven?: boolean
        utmSource?: string
    }) => {
        setApplying(true)
        try {
            const token = localStorage.getItem('token')
            const res = await fetch('/api/applications', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    jobId: params.id,
                    coverLetter: data.coverLetter,
                    resumeUrl: data.resumeUrl,
                    resumePublicId: data.resumePublicId,
                    consentGiven: data.consentGiven,
                    utmSource: data.utmSource,
                }),
            })

            if (res.ok) {
                setApplied(true)
                setShowApplyModal(false)
                setTimeout(() => {
                    router.push('/dashboard/candidate/applied')
                }, 1500)
            } else {
                const responseData = await res.json()
                throw new Error(responseData.error || 'Failed to submit application')
            }
        } catch (error: any) {
            alert(error.message || 'Failed to submit application')
            throw error
        } finally {
            setApplying(false)
        }
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-[#FAF9F6] flex flex-col font-sans">
                <Navbar />
                <div className="container mx-auto px-4 py-16 max-w-5xl">
                    <Skeleton className="h-64 w-full rounded-2xl mb-8" />
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                        <Skeleton className="lg:col-span-8 h-96 rounded-2xl" />
                        <Skeleton className="lg:col-span-4 h-96 rounded-2xl" />
                    </div>
                </div>
                <Footer />
            </div>
        )
    }

    if (!job) {
        return (
            <div className="min-h-screen bg-[#FAF9F6] flex flex-col font-sans">
                <Navbar />
                <div className="container mx-auto px-4 py-20 text-center max-w-md">
                    <Card className="bg-white border-[#E6E2D6] p-8">
                        <CardContent className="space-y-4">
                            <Briefcase className="w-12 h-12 text-[#A9BEC7] mx-auto" />
                            <h2 className="text-xl font-heading font-bold text-[#0B2536]">Job Opening Not Found</h2>
                            <p className="text-xs text-[#536775]">
                                The position you are looking for may have expired or is currently unavailable.
                            </p>
                            <Link href="/jobs">
                                <Button className="bg-[#0B3048] text-white text-xs rounded-xl">
                                    Browse All Jobs
                                </Button>
                            </Link>
                        </CardContent>
                    </Card>
                </div>
                <Footer />
            </div>
        )
    }

    const companyName = job.companyName || job.recruiter?.recruiterProfile?.companyName || 'Hirezium Employer'
    const workModeLabel = job.workMode === 'REMOTE' ? 'Remote' : job.workMode === 'HYBRID' ? 'Hybrid' : 'On-site'

    return (
        <div className="min-h-screen bg-[#FAF9F6] flex flex-col font-sans">
            {/* Global Navbar */}
            <Navbar />

            {/* Hero Section */}
            {/* Job Details Hero Section */}
            <section className="relative bg-[#061D29] text-white pt-8 pb-14 md:py-24 border-b border-white/10 overflow-hidden">

                {/* Complete Hero Background Image */}
                <div
                    aria-hidden="true"
                    className="absolute inset-0 hidden lg:block pointer-events-none"
                    style={{
                        backgroundImage: "url('/assets/Jobs/find-jobs-background.png')",
                        backgroundSize: "cover",
                        backgroundPosition: "center center",
                        backgroundRepeat: "no-repeat",
                    }}
                />

                {/* Hero Content */}
                <div className="container mx-auto px-4 sm:px-6 relative z-10 max-w-7xl">

                    {/* Back Link */}
                    <Link
                        href="/jobs"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A9BEC7] hover:text-[#B9F12F] transition-colors mb-6"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back to Jobs</span>
                    </Link>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">

                        {/* Left Column: Job Header Info */}
                        <div className="lg:col-span-8 w-full min-w-0 space-y-4">

                            {/* Job Badges */}
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-[#B9F12F] uppercase tracking-wider">
                                    <Sparkles className="w-3 h-3" />
                                    Job Details
                                </span>

                                <Badge
                                    variant="outline"
                                    className="text-[10px] uppercase tracking-wider bg-white/5 border-white/20 text-white font-semibold"
                                >
                                    {workModeLabel}
                                </Badge>
                            </div>

                            {/* Job Title */}
                            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-extrabold tracking-tight text-white leading-tight">
                                {job.title}
                            </h1>

                            {/* Company & Location */}
                            <p className="text-xs sm:text-sm text-[#A9BEC7]">
                                <strong className="text-white font-semibold">
                                    {companyName}
                                </strong>
                                {" • "}
                                {job.location || 'Multiple Locations'}
                            </p>

                            {/* Key Highlights Bar */}
                            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#A9BEC7] pt-2">

                                <div className="flex items-center gap-1.5">
                                    <MapPin className="w-3.5 h-3.5 text-[#B9F12F]" />
                                    <span>
                                        {job.location || 'Location upon request'}
                                    </span>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <Briefcase className="w-3.5 h-3.5 text-[#B9F12F]" />
                                    <span>
                                        {job.jobType
                                            ? job.jobType.replace('_', ' ')
                                            : 'Full Time'}
                                    </span>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-[#B9F12F]" />
                                    <span>
                                        {job.experience || 'Freshers & Experienced'}
                                    </span>
                                </div>

                                {job.salary && (
                                    <div className="flex items-center gap-1 font-bold text-white">
                                        <span className="text-[#B9F12F]">CTC</span>
                                        <span>{job.salary}</span>
                                    </div>
                                )}

                            </div>

                            {/* Trust Signals */}
                            <div className="pt-3 flex flex-wrap items-center gap-3 text-xs">

                                <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-white">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-[#B9F12F]" />
                                    <span>Verified Opportunity</span>
                                </div>

                                <div className="flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-white">
                                    <Zap className="w-3.5 h-3.5 text-[#B9F12F]" />
                                    <span>Recruiter typically responds in 24–48 hrs</span>
                                </div>

                            </div>
                        </div>

                        {/* Right Column: Reserved Background Artwork Space */}
                        <div
                            className="hidden lg:block lg:col-span-4 min-h-[256px]"
                            aria-hidden="true"
                        />

                    </div>
                </div>
            </section>

            {/* Main Content: Two Columns */}
            <div className="container mx-auto px-4 sm:px-6 py-10 max-w-7xl">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    {/* Left Column: Job Description & Sections (~68%) */}
                    <div className="lg:col-span-8 space-y-6">
                        {/* Section 1: About the Role */}
                        <Card className="bg-white border-[#E6E2D6] rounded-2xl shadow-xs overflow-hidden">
                            <CardHeader className="p-6 pb-3 border-b border-[#E6E2D6] bg-[#FAF9F6]">
                                <CardTitle className="text-base font-heading font-bold text-[#0B2536] flex items-center gap-2">
                                    <Briefcase className="w-4 h-4 text-[#0B3048]" />
                                    About the Role
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-6 space-y-4">
                                <div className="prose prose-sm max-w-none text-[#536775] leading-relaxed">
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                        {job.description || 'No detailed job description provided.'}
                                    </ReactMarkdown>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Section 2: Key Responsibilities (if present or extracted) */}
                        {job.requirements && (
                            <Card className="bg-white border-[#E6E2D6] rounded-2xl shadow-xs overflow-hidden">
                                <CardHeader className="p-6 pb-3 border-b border-[#E6E2D6] bg-[#FAF9F6]">
                                    <CardTitle className="text-base font-heading font-bold text-[#0B2536] flex items-center gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-[#0B3048]" />
                                        Key Responsibilities &amp; Requirements
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-6">
                                    <div className="prose prose-sm max-w-none text-[#536775] leading-relaxed">
                                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                            {job.requirements}
                                        </ReactMarkdown>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Section 3: Required Skills */}
                        {Array.isArray(job.skills) && job.skills.length > 0 && (
                            <Card className="bg-white border-[#E6E2D6] rounded-2xl shadow-xs overflow-hidden">
                                <CardHeader className="p-6 pb-3 border-b border-[#E6E2D6] bg-[#FAF9F6]">
                                    <CardTitle className="text-base font-heading font-bold text-[#0B2536] flex items-center gap-2">
                                        <Sparkles className="w-4 h-4 text-[#0B3048]" />
                                        Required Skills
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-6">
                                    <div className="flex flex-wrap gap-2">
                                        {job.skills.map((skill: string, index: number) => (
                                            <span
                                                key={index}
                                                className="px-3 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#E6E2D6] text-xs font-semibold text-[#0B2536]"
                                            >
                                                {skill}
                                            </span>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Section 4: Interview & Application Process */}
                        <Card className="bg-white border-[#E6E2D6] rounded-2xl shadow-xs overflow-hidden">
                            <CardHeader className="p-6 pb-3 border-b border-[#E6E2D6] bg-[#FAF9F6]">
                                <CardTitle className="text-base font-heading font-bold text-[#0B2536] flex items-center gap-2">
                                    <Calendar className="w-4 h-4 text-[#0B3048]" />
                                    Application &amp; Hiring Process
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-6">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E6E2D6] space-y-1.5">
                                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#0B3048] text-[#B9F12F]">
                                            Step 1
                                        </span>
                                        <h4 className="text-xs font-bold text-[#0B2536] pt-1">Apply on Portal</h4>
                                        <p className="text-[11px] text-[#536775]">Submit your profile and updated resume in seconds.</p>
                                    </div>
                                    <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E6E2D6] space-y-1.5">
                                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#0B3048] text-[#B9F12F]">
                                            Step 2
                                        </span>
                                        <h4 className="text-xs font-bold text-[#0B2536] pt-1">Recruiter Review</h4>
                                        <p className="text-[11px] text-[#536775]">Employer reviews credentials and shortlists matching candidates.</p>
                                    </div>
                                    <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E6E2D6] space-y-1.5">
                                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#0B3048] text-[#B9F12F]">
                                            Step 3
                                        </span>
                                        <h4 className="text-xs font-bold text-[#0B2536] pt-1">Interview Discussion</h4>
                                        <p className="text-[11px] text-[#536775]">Direct interview rounds scheduled by the hiring team.</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Right Column: Sticky Job Summary (~32%) */}
                    <div className="lg:col-span-4 space-y-6">
                        <Card className="bg-white border-[#E6E2D6] rounded-2xl shadow-md p-6 sticky top-24 space-y-5">
                            <h3 className="font-heading font-extrabold text-base text-[#0B2536] pb-3 border-b border-[#E6E2D6]">
                                Job Summary
                            </h3>

                            <div className="space-y-3.5 text-xs text-[#536775]">
                                <div>
                                    <span className="block text-[11px] font-bold text-[#0B2536] uppercase tracking-wider">Locations</span>
                                    <span className="text-[#536775]">{job.location || 'Multiple Locations'}</span>
                                </div>

                                <div>
                                    <span className="block text-[11px] font-bold text-[#0B2536] uppercase tracking-wider">Employment Type</span>
                                    <span className="text-[#536775]">{job.jobType ? job.jobType.replace('_', ' ') : 'Full Time'}</span>
                                </div>

                                <div>
                                    <span className="block text-[11px] font-bold text-[#0B2536] uppercase tracking-wider">Salary (CTC)</span>
                                    <span className="font-bold text-[#0B3048]">{job.salary || 'Competitive / Open for Discussion'}</span>
                                </div>

                                <div>
                                    <span className="block text-[11px] font-bold text-[#0B2536] uppercase tracking-wider">Experience</span>
                                    <span className="text-[#536775]">{job.experience || 'Freshers & Experienced Candidates'}</span>
                                </div>

                                <div>
                                    <span className="block text-[11px] font-bold text-[#0B2536] uppercase tracking-wider">Work Mode</span>
                                    <span className="text-[#536775]">{workModeLabel}</span>
                                </div>
                            </div>

                            {/* Apply Now Primary Action */}
                            <div className="pt-2 space-y-2.5">
                                {applied ? (
                                    <Button
                                        disabled
                                        className="w-full bg-emerald-600 text-white font-bold h-12 rounded-xl text-sm shadow-sm"
                                    >
                                        <CheckCircle2 className="w-4 h-4 mr-2" />
                                        Application Submitted
                                    </Button>
                                ) : (
                                    <Button
                                        onClick={handleApplyClick}
                                        className="w-full bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold h-12 rounded-xl text-sm shadow-md transition-all hover:-translate-y-0.5 flex items-center justify-center gap-1.5"
                                    >
                                        <span>Apply Now</span>
                                        <ArrowUpRight className="w-4 h-4" />
                                    </Button>
                                )}

                                <Button
                                    variant="outline"
                                    onClick={() => setSaved(!saved)}
                                    className="w-full border-[#E6E2D6] text-[#0B3048] font-semibold h-10 rounded-xl text-xs hover:bg-[#FAF9F6]"
                                >
                                    <Bookmark className={`w-3.5 h-3.5 mr-1.5 ${saved ? 'fill-[#0B3048]' : ''}`} />
                                    {saved ? 'Saved in Profile' : 'Save Job'}
                                </Button>
                            </div>

                            <p className="text-[11px] text-[#8C877A] text-center pt-1">
                                {isAuthenticated
                                    ? 'Clicking Apply Now will submit your profile credentials directly.'
                                    : 'You will be prompted to log in or create an account to apply.'}
                            </p>
                        </Card>
                    </div>
                </div>

                {/* Bottom CTA Banner */}
                <div className="mt-16 bg-[#061D29] border border-white/10 rounded-3xl p-8 md:p-12 text-white relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-96 h-full bg-gradient-to-l from-[#B9F12F]/10 to-transparent pointer-events-none" />

                    <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
                        <div className="space-y-2 text-center md:text-left">
                            <h3 className="text-2xl sm:text-3xl font-heading font-extrabold text-white">
                                Ready to Start Your Journey?
                            </h3>
                            <p className="text-xs sm:text-sm text-[#A9BEC7] max-w-lg">
                                Apply now for the <strong className="text-white">{job.title}</strong> role and take the next step in your career with Hirezium.
                            </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                            <Button
                                onClick={handleApplyClick}
                                className="bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold px-7 h-12 text-xs rounded-full shadow-md flex items-center gap-1.5"
                            >
                                <span>{applied ? 'Already Applied' : 'Apply Now'}</span>
                                <ArrowUpRight className="w-4 h-4" />
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Similar Jobs Section */}
                {similarJobs.length > 0 && (
                    <div className="mt-16 space-y-6">
                        <div className="flex items-center justify-between">
                            <h3 className="text-xl font-heading font-extrabold text-[#0B2536]">
                                Similar Jobs You Might Be Interested In
                            </h3>
                            <Link href="/jobs" className="text-xs font-bold text-[#0B3048] hover:underline flex items-center gap-1">
                                <span>View All Jobs</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                            {similarJobs.map((simJob) => (
                                <Card
                                    key={simJob.id}
                                    className="bg-white border-[#E6E2D6] rounded-2xl p-5 shadow-xs hover:border-[#0B3048]/40 transition-all card-hover flex flex-col justify-between"
                                >
                                    <div className="space-y-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <h4 className="font-heading font-bold text-sm text-[#0B2536] line-clamp-1">{simJob.title}</h4>
                                            <Badge variant="outline" className="text-[10px] text-[#0B3048] border-[#E6E2D6] bg-[#FAF9F6]">
                                                {simJob.workMode === 'REMOTE' ? 'Remote' : 'On-site'}
                                            </Badge>
                                        </div>
                                        <p className="text-xs text-[#536775]">{simJob.companyName || 'Hirezium Employer'}</p>
                                        <div className="flex items-center gap-3 text-[11px] text-[#8C877A] pt-1">
                                            <span>{simJob.location}</span>
                                            {simJob.salary && <span>• {simJob.salary}</span>}
                                        </div>
                                    </div>
                                    <Link href={`/jobs/${simJob.id}`} className="mt-4">
                                        <Button size="sm" className="w-full bg-[#0B3048] hover:bg-[#061A27] text-white text-xs h-9 rounded-xl font-semibold">
                                            View Details &amp; Apply
                                        </Button>
                                    </Link>
                                </Card>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Application Modal */}
            {job && (
                <EnhancedApplicationModal
                    open={showApplyModal}
                    onClose={() => setShowApplyModal(false)}
                    profile={profile}
                    jobId={job.id}
                    onSubmit={handleSubmitApplication}
                />
            )}

            {/* Global Footer */}
            <Footer />
        </div>
    )
}
