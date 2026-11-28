'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Search, MapPin, Briefcase, FileText, Bookmark, User, TrendingUp, Award } from 'lucide-react'
import { BrandLogo } from '@/components/BrandLogo'

export default function CandidateHomePage() {
    const router = useRouter()
    const [user, setUser] = useState<any>(null)
    const [stats, setStats] = useState({
        appliedJobs: 0,
        savedJobs: 0,
        profileCompletion: 0,
    })
    const [searchKeyword, setSearchKeyword] = useState('')
    const [searchLocation, setSearchLocation] = useState('')
    const [recommendedJobs, setRecommendedJobs] = useState<any[]>([])

    useEffect(() => {
        fetchUserData()
        fetchStats()
        fetchRecommendedJobs()
    }, [])

    const fetchUserData = async () => {
        const token = localStorage.getItem('token')
        if (!token) return

        try {
            const res = await fetch('/api/auth/me', {
                headers: { Authorization: `Bearer ${token}` }
            })
            if (res.ok) {
                const data = await res.json()
                setUser(data.user)
            }
        } catch (error) {
            console.error('Failed to fetch user data:', error)
        }
    }

    const fetchStats = async () => {
        const token = localStorage.getItem('token')
        try {
            const [applicationsRes, savedRes, userRes] = await Promise.all([
                fetch('/api/applications', {
                    headers: { Authorization: `Bearer ${token}` },
                }),
                fetch('/api/saved-jobs', {
                    headers: { Authorization: `Bearer ${token}` },
                }),
                fetch('/api/auth/me', {
                    headers: { Authorization: `Bearer ${token}` },
                }),
            ])

            const applications = await applicationsRes.json()
            const saved = await savedRes.json()
            const userData = await userRes.json()

            setStats({
                appliedJobs: applications.applications?.length || 0,
                savedJobs: saved.savedJobs?.length || 0,
                profileCompletion: userData.user?.profile?.profileCompletion || 0,
            })
        } catch (error) {
            console.error('Failed to fetch stats:', error)
        }
    }

    const fetchRecommendedJobs = async () => {
        try {
            const res = await fetch('/api/jobs?limit=6')
            if (res.ok) {
                const data = await res.json()
                setRecommendedJobs(data.jobs?.slice(0, 6) || [])
            }
        } catch (error) {
            console.error('Failed to fetch recommended jobs:', error)
        }
    }

    const handleSearch = () => {
        const params = new URLSearchParams()
        if (searchKeyword) params.set('keyword', searchKeyword)
        if (searchLocation) params.set('location', searchLocation)
        router.push(`/candidate/jobs?${params.toString()}`)
    }

    const getUserName = () => {
        if (user?.profile?.firstName && user?.profile?.lastName) {
            return `${user.profile.firstName} ${user.profile.lastName}`
        }
        return user?.email?.split('@')[0] || 'there'
    }

    return (
        <div className="min-h-screen bg-[#FAF9F6] flex flex-col font-sans">
            {/* Navbar */}
            <nav className="gradient-primary text-white border-b border-white/10 shadow-sm sticky top-0 z-50">
                <div className="container mx-auto px-4 py-3 flex items-center justify-between">
                    <BrandLogo size="default" />
                    <div className="flex items-center gap-4 text-xs sm:text-sm font-medium">
                        <Link href="/candidate/jobs" className="text-[#F2F0E9]/80 hover:text-white transition-colors">
                            Browse Jobs
                        </Link>
                        <Link href="/dashboard/candidate/applied" className="text-[#F2F0E9]/80 hover:text-white transition-colors">
                            My Applications
                        </Link>
                        <Link href="/dashboard/candidate/profile" className="text-[#F2F0E9]/80 hover:text-white transition-colors">
                            Profile
                        </Link>
                    </div>
                </div>
            </nav>

            {/* Main Content */}
            <div className="container mx-auto px-4 py-8 max-w-6xl flex-1 animate-fade-up">
                {/* Header */}
                <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B3048]">
                            Welcome back, {getUserName()}
                        </h1>
                        <p className="text-xs sm:text-sm text-[#4A463B] mt-0.5">
                            Track your applications, saved roles, and profile activity
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Link href="/candidate/jobs">
                            <Button size="sm" className="bg-[#B9F12F] text-[#0B3048] hover:bg-[#CCFF33] font-bold text-xs h-9 shadow-xs transition-all hover:-translate-y-0.5">
                                Browse Openings
                            </Button>
                        </Link>
                    </div>
                </div>

                {/* Stats Section */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                    <Card className="bg-white border-[#E6E2D6] shadow-xs card-hover">
                        <CardContent className="p-5 flex items-center justify-between">
                            <div>
                                <p className="text-xs font-medium text-[#4A463B] mb-1">Profile Completion</p>
                                <p className="text-2xl font-bold font-mono text-[#0B3048]">{stats.profileCompletion}%</p>
                            </div>
                            <div className="w-10 h-10 rounded-lg bg-[#B9F12F]/25 text-[#0B3048] flex items-center justify-center">
                                <User className="w-5 h-5" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="bg-white border-[#E6E2D6] shadow-xs card-hover">
                        <CardContent className="p-5 flex items-center justify-between">
                            <div>
                                <p className="text-xs font-medium text-[#4A463B] mb-1">Active Applications</p>
                                <p className="text-2xl font-bold font-mono text-[#0B3048]">{stats.appliedJobs}</p>
                            </div>
                            <div className="w-10 h-10 rounded-lg bg-[#0B3048]/10 text-[#0B3048] flex items-center justify-center">
                                <FileText className="w-5 h-5" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="bg-white border-[#E6E2D6] shadow-xs card-hover">
                        <CardContent className="p-5 flex items-center justify-between">
                            <div>
                                <p className="text-xs font-medium text-[#4A463B] mb-1">Saved Jobs</p>
                                <p className="text-2xl font-bold font-mono text-[#0B3048]">{stats.savedJobs}</p>
                            </div>
                            <div className="w-10 h-10 rounded-lg bg-[#0B3048]/10 text-[#0B3048] flex items-center justify-center">
                                <Bookmark className="w-5 h-5" />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Search Bar */}
                <Card className="bg-white border-[#E6E2D6] shadow-xs mb-8 p-3">
                    <div className="flex flex-col md:flex-row gap-2">
                        <div className="flex-1 flex items-center px-3 py-1.5 border-b md:border-b-0 md:border-r border-[#E6E2D6]">
                            <Search className="text-[#8C877A] mr-2 w-4 h-4 shrink-0" />
                            <Input
                                type="text"
                                placeholder="Job title or skill"
                                value={searchKeyword}
                                onChange={(e) => setSearchKeyword(e.target.value)}
                                className="border-none shadow-none text-xs sm:text-sm h-8 px-0 focus-visible:ring-0 text-[#0B3048]"
                                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                            />
                        </div>
                        <div className="flex-1 flex items-center px-3 py-1.5">
                            <MapPin className="text-[#8C877A] mr-2 w-4 h-4 shrink-0" />
                            <Input
                                type="text"
                                placeholder="Location (e.g. Remote, Hyderabad)"
                                value={searchLocation}
                                onChange={(e) => setSearchLocation(e.target.value)}
                                className="border-none shadow-none text-xs sm:text-sm h-8 px-0 focus-visible:ring-0 text-[#0B3048]"
                                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                            />
                        </div>
                        <Button
                            size="sm"
                            className="bg-[#0B3048] hover:bg-[#061A27] text-[#F2F0E9] font-semibold text-xs h-9 px-5 rounded-lg"
                            onClick={handleSearch}
                        >
                            Search
                        </Button>
                    </div>
                </Card>

                {/* Recommended Jobs */}
                <div className="mb-8">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-base font-heading font-bold text-[#0B3048]">
                            Available Openings
                        </h2>
                        <Link href="/candidate/jobs" className="text-xs font-semibold text-[#0B3048] hover:text-[#B9F12F] transition-colors">
                            View All Openings →
                        </Link>
                    </div>

                    {recommendedJobs.length > 0 ? (
                        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {recommendedJobs.map((job) => (
                                <Card
                                    key={job.id}
                                    className="bg-white border-[#E6E2D6] hover:border-[#0B3048]/40 transition-all cursor-pointer shadow-xs card-hover"
                                    onClick={() => router.push(`/jobs/${job.id}`)}
                                >
                                    <CardHeader className="p-4 pb-2">
                                        <CardTitle className="text-sm font-bold text-[#0B3048]">{job.title}</CardTitle>
                                        <p className="text-xs text-[#8C877A]">{job.location || 'Remote / India'}</p>
                                    </CardHeader>
                                    <CardContent className="p-4 pt-2">
                                        <div className="flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-100">
                                            <div className="flex items-center gap-1.5">
                                                <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                                                <span>{job.jobType ? job.jobType.replace('_', ' ') : 'Full Time'}</span>
                                            </div>
                                            {job.salary && (
                                                <span className="font-semibold text-emerald-700">{job.salary}</span>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-10 bg-white border border-slate-200 rounded-lg text-slate-500 text-xs">
                            No active openings available at the moment.
                        </div>
                    )}
                </div>

                {/* Quick Navigation Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Card
                        className="bg-white border-slate-200 hover:border-slate-300 transition-colors cursor-pointer shadow-sm p-4"
                        onClick={() => router.push('/dashboard/candidate/applied')}
                    >
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-md bg-slate-100 text-[#0E3D48] flex items-center justify-center shrink-0">
                                <FileText className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="text-xs font-bold text-slate-900">Application Pipeline</h3>
                                <p className="text-[11px] text-slate-500">Track stage milestones and status</p>
                            </div>
                        </div>
                    </Card>

                    <Card
                        className="bg-white border-slate-200 hover:border-slate-300 transition-colors cursor-pointer shadow-sm p-4"
                        onClick={() => router.push('/dashboard/candidate/profile')}
                    >
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-md bg-slate-100 text-[#0E3D48] flex items-center justify-center shrink-0">
                                <User className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="text-xs font-bold text-slate-900">Resume &amp; Profile</h3>
                                <p className="text-[11px] text-slate-500">Update contact and resume file</p>
                            </div>
                        </div>
                    </Card>

                    <Card
                        className="bg-white border-slate-200 hover:border-slate-300 transition-colors cursor-pointer shadow-sm p-4"
                        onClick={() => router.push('/dashboard/candidate/saved')}
                    >
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-md bg-slate-100 text-[#0E3D48] flex items-center justify-center shrink-0">
                                <Bookmark className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="text-xs font-bold text-slate-900">Saved Positions</h3>
                                <p className="text-[11px] text-slate-500">View roles bookmarked for later</p>
                            </div>
                        </div>
                    </Card>
                </div>
            </div>
        </div>
    )
}
