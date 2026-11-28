'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Users, Briefcase, FileText, UserCheck, LogOut, Settings, Megaphone, TrendingUp, BarChart3, Mail, Upload } from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'

export default function AdminDashboard() {
    const router = useRouter()
    const [stats, setStats] = useState({
        totalUsers: 0,
        pendingRecruiters: 0,
        totalJobs: 0,
        totalApplications: 0,
    })

    useEffect(() => {
        checkAuth()
        fetchStats()
    }, [])

    const checkAuth = async () => {
        const token = localStorage.getItem('token')
        if (!token) {
            router.push('/auth/login')
            return
        }

        try {
            const res = await fetch('/api/auth/me', {
                headers: { Authorization: `Bearer ${token}` },
            })
            if (!res.ok) throw new Error('Unauthorized')
            const data = await res.json()

            if (data.user.role !== 'ADMIN') {
                router.push('/candidate/home')
                return
            }
        } catch (error) {
            router.push('/auth/login')
        }
    }

    const fetchStats = async () => {
        const token = localStorage.getItem('token')
        try {
            const [recruitersRes, jobsRes, appsRes, candidatesRes, allRecruitersRes] = await Promise.all([
                fetch('/api/admin/recruiters?status=PENDING', {
                    headers: { Authorization: `Bearer ${token}` },
                }),
                fetch('/api/jobs?limit=1000', {
                    headers: { Authorization: `Bearer ${token}` },
                }),
                fetch('/api/applications', {
                    headers: { Authorization: `Bearer ${token}` },
                }),
                fetch('/api/admin/candidates', {
                    headers: { Authorization: `Bearer ${token}` },
                }),
                fetch('/api/admin/recruiters?status=APPROVED', {
                    headers: { Authorization: `Bearer ${token}` },
                }),
            ])

            const recruiters = await recruitersRes.json()
            const jobs = await jobsRes.json()
            const apps = await appsRes.json()
            const candidates = await candidatesRes.json()
            const allRecruiters = await allRecruitersRes.json()

            const candidateCount = candidates.candidates?.length || 0
            const recruiterCount = allRecruiters.recruiters?.length || 0

            setStats({
                totalUsers: candidateCount + recruiterCount,
                pendingRecruiters: recruiters.recruiters?.length || 0,
                totalJobs: jobs.pagination?.total ?? jobs.jobs?.length ?? 0,
                totalApplications: apps.applications?.length || 0,
            })
        } catch (error) {
            console.error('Failed to fetch stats:', error)
        }
    }

    const handleLogout = () => {
        localStorage.removeItem('token')
        localStorage.removeItem('user')
        router.push('/')
    }

    return (
        <div className="min-h-screen bg-[#FAF9F6] font-sans">
            {/* Navbar */}
            <nav className="gradient-primary text-white border-b border-white/10 shadow-sm sticky top-0 z-50">
                <div className="container mx-auto px-4 py-3 flex items-center justify-between">
                    <BrandLogo suffix="Admin" href="/dashboard/admin" />
                    <div className="flex items-center gap-2.5">
                        <Link href="/dashboard/admin/recruiters">
                            <Button size="sm" className="bg-[#B9F12F] text-[#0B3048] hover:bg-[#CCFF33] h-8 px-3 text-xs font-semibold shadow-xs transition-all hover:-translate-y-0.5">
                                <UserCheck className="w-3.5 h-3.5 mr-1 text-[#0B3048]" />
                                Invite Recruiter
                            </Button>
                        </Link>
                        <Button variant="ghost" size="sm" className="text-[#F2F0E9] hover:bg-white/10 h-8 px-2.5 text-xs font-medium" onClick={handleLogout}>
                            <LogOut className="w-3.5 h-3.5 mr-1" />
                            Logout
                        </Button>
                    </div>
                </div>
            </nav>

            {/* Content */}
            <div className="container mx-auto px-4 py-8 max-w-6xl animate-fade-up">
                <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B3048]">
                            Admin Workspace
                        </h1>
                        <p className="text-xs sm:text-sm text-[#4A463B] mt-0.5">
                            System-wide overview of campaigns, jobs, recruiters, and candidates
                        </p>
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <Card className="bg-white border-[#E6E2D6] shadow-xs card-hover">
                        <CardContent className="p-5">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-medium text-[#4A463B]">Pending Recruiters</span>
                                <div className="w-7 h-7 rounded-md bg-[#0B3048]/10 text-[#0B3048] flex items-center justify-center">
                                    <UserCheck className="h-4 w-4" />
                                </div>
                            </div>
                            <div className="text-2xl font-bold font-mono text-[#0B3048]">{stats.pendingRecruiters}</div>
                            <p className="text-[11px] text-[#8C877A] mt-1">Awaiting approval</p>
                        </CardContent>
                    </Card>

                    <Card className="bg-white border-[#E6E2D6] shadow-xs card-hover">
                        <CardContent className="p-5">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-medium text-[#4A463B]">Total Jobs</span>
                                <div className="w-7 h-7 rounded-md bg-[#0B3048]/10 text-[#0B3048] flex items-center justify-center">
                                    <Briefcase className="h-4 w-4" />
                                </div>
                            </div>
                            <div className="text-2xl font-bold font-mono text-[#0B3048]">{stats.totalJobs}</div>
                            <p className="text-[11px] text-[#8C877A] mt-1">Across all recruiters</p>
                        </CardContent>
                    </Card>

                    <Card className="bg-white border-[#E6E2D6] shadow-xs card-hover">
                        <CardContent className="p-5">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-medium text-[#4A463B]">Applications</span>
                                <div className="w-7 h-7 rounded-md bg-[#B9F12F]/30 text-[#0B3048] flex items-center justify-center">
                                    <FileText className="h-4 w-4" />
                                </div>
                            </div>
                            <div className="text-2xl font-bold font-mono text-[#0B3048]">{stats.totalApplications}</div>
                            <p className="text-[11px] text-[#8C877A] mt-1">System-wide received</p>
                        </CardContent>
                    </Card>

                    <Card className="bg-white border-[#E6E2D6] shadow-xs card-hover">
                        <CardContent className="p-5">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-medium text-[#4A463B]">Registered Users</span>
                                <div className="w-7 h-7 rounded-md bg-[#0B3048]/10 text-[#0B3048] flex items-center justify-center">
                                    <Users className="h-4 w-4" />
                                </div>
                            </div>
                            <div className="text-2xl font-bold font-mono text-[#0B3048]">{stats.totalUsers}</div>
                            <p className="text-[11px] text-[#8C877A] mt-1">All candidate &amp; recruiter accounts</p>
                        </CardContent>
                    </Card>
                </div>

                {/* Quick Actions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card
                        className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs p-5 card-hover"
                        onClick={() => router.push('/dashboard/admin/campaigns')}
                    >
                        <div className="flex items-start justify-between gap-3 mb-2">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-md bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                    <Megaphone className="w-4 h-4" />
                                </div>
                                <CardTitle className="text-sm font-bold text-[#0B3048]">
                                    Advertising Campaigns &amp; Enquiries
                                </CardTitle>
                            </div>
                            <span className="text-[10px] font-bold font-mono bg-[#B9F12F] text-[#0B3048] border border-[#B9F12F] px-2 py-0.5 rounded">
                                CORE HUB
                            </span>
                        </div>
                        <p className="text-xs text-[#4A463B] leading-relaxed">
                            Review client hiring requirements, manage advertising campaigns &amp; export Excel reports
                        </p>
                    </Card>

                    <Card
                        className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs p-5 card-hover"
                        onClick={() => router.push('/dashboard/admin/recruiters')}
                    >
                        <div className="flex items-start justify-between gap-3 mb-2">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-md bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                    <UserCheck className="w-4 h-4" />
                                </div>
                                <CardTitle className="text-sm font-bold text-[#0B3048]">
                                    Manage &amp; Invite Recruiters
                                </CardTitle>
                            </div>
                            {stats.pendingRecruiters > 0 && (
                                <Badge variant="destructive" className="text-[10px] px-2 py-0.5">
                                    {stats.pendingRecruiters} Pending
                                </Badge>
                            )}
                        </div>
                        <p className="text-xs text-[#4A463B] leading-relaxed">
                            Send invitation emails to authorized recruiters and manage profile approvals
                        </p>
                    </Card>

                    <Card
                        className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs p-5 card-hover"
                        onClick={() => router.push('/dashboard/admin/jobs')}
                    >
                        <div className="flex items-center gap-2.5 mb-2">
                            <div className="w-8 h-8 rounded-md bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                <Briefcase className="w-4 h-4" />
                            </div>
                            <CardTitle className="text-sm font-bold text-[#0B3048]">
                                Manage All Jobs
                            </CardTitle>
                        </div>
                        <p className="text-xs text-[#4A463B] leading-relaxed">
                            View, edit, filter, and inspect all published and archived job postings
                        </p>
                    </Card>

                    <Card
                        className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs p-5 card-hover"
                        onClick={() => router.push('/dashboard/admin/applicants')}
                    >
                        <div className="flex items-center gap-2.5 mb-2">
                            <div className="w-8 h-8 rounded-md bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                <FileText className="w-4 h-4" />
                            </div>
                            <CardTitle className="text-sm font-bold text-[#0B3048]">
                                View All Applicants
                            </CardTitle>
                        </div>
                        <p className="text-xs text-[#4A463B] leading-relaxed">
                            System-wide applicant tracker with 5-stage pipeline and full audit timelines
                        </p>
                    </Card>

                    <Card
                        className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs p-5 card-hover"
                        onClick={() => router.push('/dashboard/admin/candidates')}
                    >
                        <div className="flex items-center gap-2.5 mb-2">
                            <div className="w-8 h-8 rounded-md bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                <Users className="w-4 h-4" />
                            </div>
                            <CardTitle className="text-sm font-bold text-[#0B3048]">
                                Manage Candidates
                            </CardTitle>
                        </div>
                        <p className="text-xs text-[#4A463B] leading-relaxed">
                            Search, filter, and export registered candidate profile data and resumes
                        </p>
                    </Card>

                    <Card
                        className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs p-5 card-hover"
                        onClick={() => router.push('/dashboard/admin/analytics')}
                    >
                        <div className="flex items-center gap-2.5 mb-2">
                            <div className="w-8 h-8 rounded-md bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                <TrendingUp className="w-4 h-4" />
                            </div>
                            <CardTitle className="text-sm font-bold text-[#0B3048]">
                                Placement Analytics
                            </CardTitle>
                        </div>
                        <p className="text-xs text-[#4A463B] leading-relaxed">
                            View placement metrics, hiring conversions, and 12-month recruitment statistics
                        </p>
                    </Card>

                    <Card
                        className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs p-5 card-hover"
                        onClick={() => router.push('/dashboard/admin/placements')}
                    >
                        <div className="flex items-center gap-2.5 mb-2">
                            <div className="w-8 h-8 rounded-md bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                <Upload className="w-4 h-4" />
                            </div>
                            <CardTitle className="text-sm font-bold text-[#0B3048]">
                                Placement Data
                            </CardTitle>
                        </div>
                        <p className="text-xs text-[#4A463B] leading-relaxed">
                            Upload placement data via spreadsheet to update the home page showcase
                        </p>
                    </Card>

                    <Card
                        className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs p-5 card-hover"
                        onClick={() => router.push('/dashboard/admin/email')}
                    >
                        <div className="flex items-center gap-2.5 mb-2">
                            <div className="w-8 h-8 rounded-md bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                <Mail className="w-4 h-4" />
                            </div>
                            <CardTitle className="text-sm font-bold text-[#0B3048]">
                                Email Candidates
                            </CardTitle>
                        </div>
                        <p className="text-xs text-[#4A463B] leading-relaxed">
                            Send bulk personalized emails to candidate lists via Excel file upload
                        </p>
                    </Card>

                    <Card
                        className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs p-5 card-hover"
                        onClick={() => router.push('/dashboard/admin/settings')}
                    >
                        <div className="flex items-center gap-2.5 mb-2">
                            <div className="w-8 h-8 rounded-md bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                <Settings className="w-4 h-4" />
                            </div>
                            <CardTitle className="text-sm font-bold text-[#0B3048]">
                                Account Settings
                            </CardTitle>
                        </div>
                        <p className="text-xs text-[#4A463B] leading-relaxed">
                            Update administrator security credentials and contact settings
                        </p>
                    </Card>
                </div>
            </div>
        </div>
    )
}
