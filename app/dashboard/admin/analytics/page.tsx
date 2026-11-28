'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    LineChart,
    Line,
} from 'recharts'
import {
    TrendingUp,
    Users,
    Briefcase,
    Award,
    ArrowLeft,
    Upload,
    Calendar,
    CheckCircle2,
    Loader2,
    FileSpreadsheet
} from 'lucide-react'

interface PlacementData {
    totalPlacements: number
    placementsByJob: Array<{
        jobId: string
        jobTitle: string
        selectedCount: number
        totalApplications: number
        conversionRate: string
    }>
    placementsByMonth: Array<{
        month: string
        count: number
    }>
    summary: {
        totalJobs: number
        jobsWithPlacements: number
    }
}

export default function AdminAnalyticsPage() {
    const [data, setData] = useState<PlacementData | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        fetchAnalytics()
    }, [])

    const fetchAnalytics = async () => {
        try {
            const token = localStorage.getItem('token')
            const res = await fetch('/api/analytics/placements', {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            })

            if (res.ok) {
                const analyticsData = await res.json()
                setData(analyticsData)
            }
        } catch (error) {
            console.error('Failed to fetch analytics:', error)
        } finally {
            setLoading(false)
        }
    }

    if (loading) {
        return (
            <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-[#0B3048]" />
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-[#FAF9F6]">
            {/* Top Bar */}
            <nav className="bg-[#0B3048] border-b border-white/10 sticky top-0 z-30 shadow-xs">
                <div className="container mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/dashboard/admin"
                            className="flex items-center gap-1.5 text-xs font-semibold text-[#F2F0E9] hover:text-[#B9F12F] transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            <span>Dashboard</span>
                        </Link>
                        <span className="text-white/30">|</span>
                        <span className="text-base sm:text-lg font-heading font-bold text-white flex items-center gap-2">
                            <TrendingUp className="w-4 h-4 text-[#B9F12F]" />
                            System-Wide Placement Analytics
                        </span>
                    </div>

                    <Link href="/dashboard/admin/placements">
                        <Button size="sm" variant="outline" className="bg-white/10 hover:bg-white/15 text-[#F2F0E9] border-white/20 text-xs font-semibold">
                            <Upload className="w-3.5 h-3.5 mr-1.5 text-[#B9F12F]" />
                            Upload Placement Data
                        </Button>
                    </Link>
                </div>
            </nav>

            <div className="container mx-auto px-4 py-8 max-w-6xl animate-fade-up">
                {/* Header */}
                <div className="mb-8">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#B9F12F]/20 text-[#0B3048] text-xs font-bold font-mono uppercase tracking-wider mb-2">
                        <Award className="w-3.5 h-3.5" /> Performance &amp; Conversion Reports
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B3048]">
                        Placement Analytics
                    </h1>
                    <p className="text-xs sm:text-sm text-[#4A463B] mt-1">
                        High-level metrics on candidates selected, hiring conversion ratios across openings, and annual trends.
                    </p>
                </div>

                {/* Summary Metric Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
                    <Card className="bg-white border-[#E6E2D6] shadow-xs card-hover">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-xs font-semibold text-[#8C877A] uppercase tracking-wider">Total Placements</p>
                                    <p className="text-3xl font-heading font-extrabold text-[#0B3048] mt-1">
                                        {data?.totalPlacements || 0}
                                    </p>
                                    <p className="text-[11px] text-emerald-600 font-medium mt-1">Confirmed selected hires</p>
                                </div>
                                <div className="w-12 h-12 rounded-xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                    <Award className="w-6 h-6" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="bg-white border-[#E6E2D6] shadow-xs card-hover">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-xs font-semibold text-[#8C877A] uppercase tracking-wider">Active Openings</p>
                                    <p className="text-3xl font-heading font-extrabold text-[#0B3048] mt-1">
                                        {data?.summary.totalJobs || 0}
                                    </p>
                                    <p className="text-[11px] text-[#4A463B] mt-1">Managed across system</p>
                                </div>
                                <div className="w-12 h-12 rounded-xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                    <Briefcase className="w-6 h-6" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="bg-white border-[#E6E2D6] shadow-xs card-hover">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-xs font-semibold text-[#8C877A] uppercase tracking-wider">Jobs With Placements</p>
                                    <p className="text-3xl font-heading font-extrabold text-[#0B3048] mt-1">
                                        {data?.summary.jobsWithPlacements || 0}
                                    </p>
                                    <p className="text-[11px] text-emerald-600 font-medium mt-1">
                                        {data?.summary.totalJobs ? ((data.summary.jobsWithPlacements / data.summary.totalJobs) * 100).toFixed(0) : 0}% success rate
                                    </p>
                                </div>
                                <div className="w-12 h-12 rounded-xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                    <CheckCircle2 className="w-6 h-6" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="bg-white border-[#E6E2D6] shadow-xs card-hover">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-xs font-semibold text-[#8C877A] uppercase tracking-wider">Avg Conversion</p>
                                    <p className="text-3xl font-heading font-extrabold text-[#0B3048] mt-1">
                                        {data?.placementsByJob && data.placementsByJob.length > 0
                                            ? (data.placementsByJob.reduce((acc, job) => acc + parseFloat(job.conversionRate), 0) / data.placementsByJob.length).toFixed(1)
                                            : '0.0'}%
                                    </p>
                                    <p className="text-[11px] text-[#4A463B] mt-1">Applicant to hire ratio</p>
                                </div>
                                <div className="w-12 h-12 rounded-xl bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                                    <TrendingUp className="w-6 h-6" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Placements by Month Chart */}
                {data?.placementsByMonth && data.placementsByMonth.length > 0 && (
                    <Card className="bg-white border-[#E6E2D6] shadow-xs mb-8 rounded-xl overflow-hidden">
                        <CardHeader className="bg-[#FAF9F6] border-b border-[#E6E2D6] p-5">
                            <CardTitle className="text-base font-bold text-[#0B3048] flex items-center gap-2">
                                <Calendar className="w-4 h-4 text-[#0B3048]" />
                                Placements Trend (Past 12 Months)
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-6">
                            <ResponsiveContainer width="100%" height={320}>
                                <LineChart data={data.placementsByMonth}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#E6E2D6" vertical={false} />
                                    <XAxis dataKey="month" stroke="#8C877A" fontSize={11} />
                                    <YAxis stroke="#8C877A" fontSize={11} allowDecimals={false} />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: '#0B3048',
                                            borderRadius: '8px',
                                            border: 'none',
                                            color: '#F2F0E9',
                                            fontSize: '12px'
                                        }}
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="count"
                                        stroke="#0B3048"
                                        strokeWidth={3}
                                        dot={{ fill: '#B9F12F', r: 5, stroke: '#0B3048', strokeWidth: 2 }}
                                        activeDot={{ r: 7, fill: '#B9F12F' }}
                                        name="Placements"
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                )}

                {/* Placements by Job Breakdown */}
                {data?.placementsByJob && data.placementsByJob.length > 0 && (
                    <Card className="bg-white border-[#E6E2D6] shadow-xs mb-8 rounded-xl overflow-hidden">
                        <CardHeader className="bg-[#FAF9F6] border-b border-[#E6E2D6] p-5">
                            <CardTitle className="text-base font-bold text-[#0B3048] flex items-center gap-2">
                                <Briefcase className="w-4 h-4 text-[#0B3048]" />
                                Placements Breakdown by Job Opening
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-6">
                            <ResponsiveContainer width="100%" height={360}>
                                <BarChart data={data.placementsByJob.slice(0, 10)}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#E6E2D6" vertical={false} />
                                    <XAxis
                                        dataKey="jobTitle"
                                        stroke="#8C877A"
                                        fontSize={10}
                                        angle={-25}
                                        textAnchor="end"
                                        height={70}
                                    />
                                    <YAxis stroke="#8C877A" fontSize={11} allowDecimals={false} />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: '#0B3048',
                                            borderRadius: '8px',
                                            border: 'none',
                                            color: '#F2F0E9',
                                            fontSize: '12px'
                                        }}
                                    />
                                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                                    <Bar dataKey="selectedCount" fill="#0B3048" name="Placements (Selected)" radius={[4, 4, 0, 0]} />
                                    <Bar dataKey="totalApplications" fill="#E6E2D6" name="Total Applications" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                )}

                {/* Job Conversion Table */}
                {data?.placementsByJob && data.placementsByJob.length > 0 && (
                    <Card className="bg-white border-[#E6E2D6] shadow-xs rounded-xl overflow-hidden">
                        <CardHeader className="bg-[#FAF9F6] border-b border-[#E6E2D6] p-5">
                            <CardTitle className="text-base font-bold text-[#0B3048]">
                                Detailed Conversion Performance
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-[#FAF9F6] text-[#8C877A] uppercase tracking-wider font-semibold border-b border-[#E6E2D6]">
                                        <tr>
                                            <th className="py-3 px-5">Job Title</th>
                                            <th className="py-3 px-5 text-center">Applications</th>
                                            <th className="py-3 px-5 text-center">Selected</th>
                                            <th className="py-3 px-5 text-center">Conversion Rate</th>
                                            <th className="py-3 px-5 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#E6E2D6]">
                                        {data.placementsByJob.map((job) => (
                                            <tr key={job.jobId} className="hover:bg-[#FAF9F6] transition-colors">
                                                <td className="py-3.5 px-5 font-bold text-[#0B3048]">
                                                    {job.jobTitle}
                                                </td>
                                                <td className="py-3.5 px-5 text-center text-[#4A463B]">
                                                    {job.totalApplications}
                                                </td>
                                                <td className="py-3.5 px-5 text-center font-bold text-emerald-600">
                                                    {job.selectedCount}
                                                </td>
                                                <td className="py-3.5 px-5 text-center">
                                                    <span className="inline-block px-2.5 py-0.5 rounded-full font-mono font-semibold bg-[#B9F12F]/20 text-[#0B3048]">
                                                        {job.conversionRate}%
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-5 text-right">
                                                    <Link href={`/dashboard/admin/applicants?jobId=${job.jobId}`}>
                                                        <Button size="sm" variant="ghost" className="h-7 text-xs text-[#0B3048] hover:bg-[#F2F0E9] font-medium">
                                                            View Candidates →
                                                        </Button>
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        </div>
    )
}
