'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
    ArrowLeft,
    ArrowRight,
    BrainCircuit,
    Database,
    Sparkles,
    Mail,
    BarChart3,
    AlertCircle,
    RefreshCw,
    FileSpreadsheet,
    Users,
    Briefcase,
    Megaphone,
    Activity,
} from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'

interface HubMetrics {
    totalExternalCandidates: number
    totalRegisteredCandidates: number
    totalCandidatesImported: number
    availableJobOpenings: number
    candidatesMatched: number | null
    totalCampaigns: number
    applicationsGeneratedThroughCampaigns: number | null
    totalEmailNotifications: number
    externalLinkedCount: number
    externalPendingCount: number
    importBatchCount: number
}

export default function CandidateIntelligenceHubPage() {
    const router = useRouter()
    const [authorized, setAuthorized] = useState(false)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [metrics, setMetrics] = useState<HubMetrics | null>(null)

    useEffect(() => {
        verifyAdminAndLoad()
    }, [])

    const verifyAdminAndLoad = async () => {
        setLoading(true)
        setError(null)
        try {
            const meRes = await fetch('/api/auth/me', {

            })
            if (!meRes.ok) {
                router.replace('/auth/login?redirect=/dashboard/admin/candidate-intelligence')
                return
            }
            const meData = await meRes.json()
            if (meData.user?.role !== 'ADMIN') {
                router.replace(
                    meData.user?.role === 'RECRUITER' ? '/dashboard/recruiter' : '/candidate/home'
                )
                return
            }

            setAuthorized(true)

            const summaryRes = await fetch('/api/admin/candidate-intelligence/summary', {

            })
            if (!summaryRes.ok) {
                throw new Error('Could not load overview metrics')
            }
            const summaryData = await summaryRes.json()
            setMetrics(summaryData.metrics)
        } catch (err: any) {
            console.error('Candidate Intelligence Hub load error:', err)
            setError(err?.message || 'Failed to load hub overview metrics.')
        } finally {
            setLoading(false)
        }
    }

    const metricCards = [
        {
            label: 'External Candidates',
            value: metrics?.totalExternalCandidates,
            sub: `${metrics?.externalPendingCount ?? 0} pending • ${metrics?.externalLinkedCount ?? 0} linked`,
            icon: Database,
        },
        {
            label: 'Registered Candidates',
            value: metrics?.totalRegisteredCandidates,
            sub: 'Active Hirezium accounts',
            icon: Users,
        },
        {
            label: 'Total Imported',
            value: metrics?.totalCandidatesImported,
            sub: `Across ${metrics?.importBatchCount ?? 0} batch(es)`,
            icon: FileSpreadsheet,
        },
        {
            label: 'Active Job Openings',
            value: metrics?.availableJobOpenings,
            sub: 'Available for matching',
            icon: Briefcase,
        },
        {
            label: 'Candidates Matched',
            value: metrics?.candidatesMatched,
            sub: 'Computed on-demand per job',
            icon: Sparkles,
        },
        {
            label: 'Email Campaigns',
            value: metrics?.totalCampaigns,
            sub: `${metrics?.totalEmailNotifications ?? 0} emails queued/sent`,
            icon: Megaphone,
        },
        {
            label: 'Campaign Applications',
            value: metrics?.applicationsGeneratedThroughCampaigns,
            sub: 'Verified campaign conversions',
            icon: Activity,
        },
    ]

    const modules = [
        {
            key: 'database',
            title: 'Candidate Database',
            description:
                'Import and manage isolated external candidate records without automatically creating user accounts.',
            href: '/dashboard/admin/external-candidates?tab=database',
            cta: 'Open Candidate Database',
            badge: 'Phase 1',
            icon: Database,
            features: [
                'Excel / CSV bulk import',
                'Column detection & mapping',
                'Duplicate & format validation',
                'Import batch history',
                'Search, filter & suppression controls',
            ],
            secondaryHref: '/dashboard/admin/external-candidates?tab=import',
            secondaryLabel: 'Import Excel/CSV',
        },
        {
            key: 'matching',
            title: 'Job Matching Intelligence',
            description:
                'Discover relevant candidates for existing Hirezium jobs across both registered and external candidate pools.',
            href: '/dashboard/admin/external-candidates?tab=matching',
            cta: 'Open Matching Engine',
            badge: 'Phase 2',
            icon: Sparkles,
            features: [
                'Select published Hirezium jobs',
                'Unified Registered + External search',
                'Rule-based match score & breakdown',
                'Source labeling on every result',
                'Matched & missing skill details',
            ],
        },
        {
            key: 'campaigns',
            title: 'Email Campaigns',
            description:
                'Compose, preview, test, and send personalized Hirezium-branded recruitment email campaigns.',
            href: '/dashboard/admin/email',
            cta: 'Open Email Composer',
            badge: 'Phase 3',
            icon: Mail,
            features: [
                'Excel column mapping & inline edit',
                'Personalized {{name}} / {{firstName}} tags',
                'Branded desktop & mobile preview',
                'Controlled test email sending',
                'Outbox logs & retry controls',
            ],
            secondaryHref: '/dashboard/admin/email-logs#campaigns',
            secondaryLabel: 'Campaign Attribution',
        },
        {
            key: 'analytics',
            title: 'Analytics & Reports',
            description:
                'Monitor placement metrics, email delivery health, outbox performance, and import batch audit trails.',
            href: '/dashboard/admin/analytics',
            cta: 'Open Placement Analytics',
            badge: 'Phase 4',
            icon: BarChart3,
            features: [
                'Placement & recruitment analytics',
                'Email delivery health & stats',
                'Import batch & audit history',
                'Campaign & enquiry overview',
            ],
            secondaryHref: '/dashboard/admin/external-candidates?tab=audit',
            secondaryLabel: 'View Audit Logs',
        },
    ]

    if (!authorized && loading) {
        return (
            <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
                <div className="space-y-3 w-full max-w-md">
                    <Skeleton className="h-8 w-3/4 mx-auto" />
                    <Skeleton className="h-4 w-1/2 mx-auto" />
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-[#FAF9F6] font-sans pb-16">
            {/* Top Bar */}
            <nav className="bg-[#061D29] text-white border-b border-white/10 shadow-sm sticky top-0 z-50">
                <div className="container mx-auto px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <BrandLogo suffix="Admin" href="/dashboard/admin" />
                        <span className="text-white/25 hidden sm:inline">|</span>
                        <Link
                            href="/dashboard/admin"
                            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-[#F2F0E9]/80 hover:text-[#B9F12F] transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            <span>Admin Dashboard</span>
                        </Link>
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={verifyAdminAndLoad}
                        disabled={loading}
                        className="text-[#F2F0E9] hover:bg-white/10 text-xs"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
                        Refresh
                    </Button>
                </div>
            </nav>

            <div className="container mx-auto px-4 py-8 max-w-6xl space-y-8">
                {/* Mobile Back Link */}
                <div className="sm:hidden">
                    <Link
                        href="/dashboard/admin"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3048] hover:underline"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Back to Admin Dashboard
                    </Link>
                </div>

                {/* Hub Hero Header */}
                <section className="rounded-2xl bg-gradient-to-br from-[#061D29] to-[#0B3048] text-[#FAF9F6] p-6 sm:p-8 border border-[#0B3048] border-b-4 border-b-[#B9F12F] shadow-md">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-[#B9F12F]/15 border border-[#B9F12F]/40 text-[#B9F12F] flex items-center justify-center shrink-0">
                            <BrainCircuit className="w-6 h-6" />
                        </div>
                        <div className="flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-2xl sm:text-3xl font-heading font-extrabold tracking-tight">
                                    Candidate Intelligence Hub
                                </h1>
                                <Badge className="bg-[#B9F12F] text-[#061D29] font-mono text-[10px] font-bold">
                                    ADMIN WORKSPACE
                                </Badge>
                            </div>
                            <p className="text-sm text-[#FAF9F6]/80 max-w-3xl leading-relaxed">
                                Manage external candidate databases, discover job matches across registered and external pools, launch recruitment campaigns, and monitor performance from one centralized workspace.
                            </p>
                        </div>
                        <Link href="/dashboard/admin/email-logs#campaigns" className="shrink-0">
                            <Button className="min-h-[42px] bg-[#B9F12F] hover:bg-[#a6dc24] text-[#061D29] text-xs font-bold">
                                <BarChart3 className="w-4 h-4 mr-1.5" />
                                Campaign Attribution
                            </Button>
                        </Link>
                    </div>
                </section>

                {/* Error Alert */}
                {error && (
                    <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-sm text-rose-800">
                            <AlertCircle className="w-5 h-5 shrink-0" />
                            <span>{error}</span>
                        </div>
                        <Button size="sm" variant="outline" onClick={verifyAdminAndLoad} className="border-rose-300 text-rose-800 shrink-0">
                            Retry
                        </Button>
                    </div>
                )}

                {/* Overview Metrics */}
                <section className="space-y-3">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-bold uppercase tracking-wider text-[#0B3048]">
                            Overview Metrics (Live Database)
                        </h2>
                    </div>

                    {loading ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                            {Array.from({ length: 7 }).map((_, idx) => (
                                <Card key={idx} className="bg-white border-[#E6E2D6] p-4 space-y-2">
                                    <Skeleton className="h-3.5 w-24" />
                                    <Skeleton className="h-7 w-16" />
                                    <Skeleton className="h-3 w-32" />
                                </Card>
                            ))}
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                            {metricCards.map((item) => {
                                const Icon = item.icon
                                return (
                                    <Card key={item.label} className="bg-white border-[#E6E2D6] shadow-xs">
                                        <CardContent className="p-4">
                                            <div className="flex items-center justify-between gap-2 mb-2">
                                                <span className="text-xs font-medium text-[#4A463B] leading-tight">
                                                    {item.label}
                                                </span>
                                                <div className="w-7 h-7 rounded-md bg-[#0B3048]/10 text-[#0B3048] flex items-center justify-center shrink-0">
                                                    <Icon className="w-3.5 h-3.5" />
                                                </div>
                                            </div>
                                            {item.value === null || item.value === undefined ? (
                                                <div className="text-sm font-semibold text-[#8C877A] italic">
                                                    Not tracked yet
                                                </div>
                                            ) : (
                                                <div className="text-2xl font-bold font-mono text-[#061D29]">
                                                    {item.value.toLocaleString()}
                                                </div>
                                            )}
                                            <p className="text-[11px] text-[#8C877A] mt-1">{item.sub}</p>
                                        </CardContent>
                                    </Card>
                                )
                            })}
                        </div>
                    )}
                </section>

                {/* Four Core Module Cards */}
                <section className="space-y-3">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-[#0B3048]">
                        Intelligence Modules
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {modules.map((mod) => {
                            const Icon = mod.icon
                            return (
                                <Card
                                    key={mod.key}
                                    className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all shadow-xs flex flex-col justify-between"
                                >
                                    <CardHeader className="pb-3">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-lg bg-[#061D29] text-[#B9F12F] flex items-center justify-center shrink-0">
                                                    <Icon className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <CardTitle className="text-base font-bold text-[#061D29]">
                                                        {mod.title}
                                                    </CardTitle>
                                                    <Badge
                                                        variant="outline"
                                                        className="mt-1 text-[10px] font-mono border-[#0B3048]/20 text-[#0B3048] bg-[#FAF9F6]"
                                                    >
                                                        {mod.badge}
                                                    </Badge>
                                                </div>
                                            </div>
                                        </div>
                                        <CardDescription className="text-xs sm:text-sm text-[#4A463B] pt-2 leading-relaxed">
                                            {mod.description}
                                        </CardDescription>
                                    </CardHeader>

                                    <CardContent className="space-y-4">
                                        <ul className="space-y-1.5 text-xs text-[#4A463B] border-t border-[#E6E2D6]/70 pt-3">
                                            {mod.features.map((feat) => (
                                                <li key={feat} className="flex items-center gap-2">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-[#B9F12F] shrink-0" />
                                                    <span>{feat}</span>
                                                </li>
                                            ))}
                                        </ul>

                                        <div className="flex flex-wrap items-center gap-2 pt-1">
                                            <Link href={mod.href} className="flex-1 min-w-[180px]">
                                                <Button className="w-full min-h-[42px] bg-[#0B3048] hover:bg-[#061D29] text-[#FAF9F6] text-xs font-semibold">
                                                    {mod.cta}
                                                    <ArrowRight className="w-3.5 h-3.5 ml-1.5 text-[#B9F12F]" />
                                                </Button>
                                            </Link>
                                            {mod.secondaryHref && mod.secondaryLabel && (
                                                <Link href={mod.secondaryHref}>
                                                    <Button
                                                        variant="outline"
                                                        className="min-h-[42px] border-[#E6E2D6] text-[#0B3048] hover:bg-[#FAF9F6] text-xs font-medium"
                                                    >
                                                        {mod.secondaryLabel}
                                                    </Button>
                                                </Link>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            )
                        })}
                    </div>
                </section>
            </div>
        </div>
    )
}
