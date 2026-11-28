'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import YearlyPlacementsChart from '@/components/charts/YearlyPlacementsChart'
import { TrendingUp, Users, Calendar, Award, Building2, CheckCircle2 } from 'lucide-react'

interface PlacementData {
    yearlyStats: Array<{ year: number; totalPlaced: number }>
    availableYears: number[]
    totalCompaniesCount?: number
}

export default function PlacementAnalytics() {
    const [data, setData] = useState<PlacementData | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        fetchPlacementData()
    }, [])

    const fetchPlacementData = async () => {
        try {
            setLoading(true)
            // Fetch without company details to protect company confidentiality
            const response = await fetch('/api/analytics/placements/public?includeCompanies=false')

            if (!response.ok) {
                throw new Error('Failed to fetch placement data')
            }

            const result = await response.json()
            setData(result)
        } catch (err) {
            console.error('Error fetching placement analytics:', err)
            setError('Failed to load placement analytics')
        } finally {
            setLoading(false)
        }
    }

    if (loading) {
        return (
            <section className="py-16 bg-slate-50 border-t border-gray-200">
                <div className="container mx-auto px-4 text-center">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-[#124A59] border-t-transparent" />
                    <p className="text-xs text-gray-500 mt-2">Loading placement statistics...</p>
                </div>
            </section>
        )
    }

    if (error || !data || !data.yearlyStats || data.yearlyStats.length === 0) {
        return null // Gracefully omit if no data exists
    }

    // Sort yearlyStats ascending by year
    const sortedStats = [...data.yearlyStats].sort((a, b) => a.year - b.year)

    // Calculate aggregate metrics
    const totalPlacements = sortedStats.reduce((sum, stat) => sum + stat.totalPlaced, 0)
    const latestYearStat = sortedStats[sortedStats.length - 1]
    const yearsCount = data.availableYears?.length || sortedStats.length
    const partnerCount = data.totalCompaniesCount || 50
    const averagePerYear = Math.round(totalPlacements / (sortedStats.length || 1))

    return (
        <section className="py-20 bg-[#FAF9F6] border-t border-[#E6E2D6]">
            <div className="container mx-auto px-4">
                {/* Section Header */}
                <div className="max-w-3xl mx-auto text-center mb-14">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#B9F12F]/20 border border-[#B9F12F]/40 text-[#0B3048] text-xs font-semibold uppercase tracking-wider mb-4">
                        <TrendingUp className="w-4 h-4 text-[#0B3048]" />
                        <span>Proven Track Record</span>
                    </div>
                    <h2 className="text-3xl md:text-4xl font-heading font-extrabold text-[#0B3048] mb-4">
                        Candidates Placed Across Hiring Campaigns
                    </h2>
                    <p className="text-base text-[#4A463B] leading-relaxed max-w-2xl mx-auto">
                        Track record of connecting qualified job seekers with hiring opportunities through targeted digital recruitment advertising and multi-channel campaigns.
                    </p>
                </div>

                {/* 4 Key Stat Metric Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 max-w-6xl mx-auto mb-12">
                    <Card className="border border-[#E6E2D6] shadow-xs card-hover bg-white">
                        <CardContent className="p-6 text-center">
                            <div className="w-10 h-10 rounded-lg bg-[#0B3048] text-[#B9F12F] mx-auto mb-3 flex items-center justify-center">
                                <Users className="w-5 h-5" />
                            </div>
                            <div className="text-2xl sm:text-3xl font-bold font-heading font-mono tabular-nums text-[#0B3048] mb-1">
                                {totalPlacements.toLocaleString()}+
                            </div>
                            <div className="text-xs font-semibold text-[#0B3048]">Total Placements</div>
                            <div className="text-[11px] text-[#8C877A] mt-0.5">Cumulative career opportunities</div>
                        </CardContent>
                    </Card>

                    <Card className="border border-[#E6E2D6] shadow-xs card-hover bg-white">
                        <CardContent className="p-6 text-center">
                            <div className="w-10 h-10 rounded-lg bg-[#B9F12F]/30 text-[#0B3048] mx-auto mb-3 flex items-center justify-center">
                                <TrendingUp className="w-5 h-5" />
                            </div>
                            <div className="text-2xl sm:text-3xl font-bold font-heading font-mono tabular-nums text-[#0B3048] mb-1">
                                {latestYearStat ? latestYearStat.totalPlaced.toLocaleString() : '3,500'}+
                            </div>
                            <div className="text-xs font-semibold text-[#0B3048]">
                                Placed in {latestYearStat?.year || 'Recent Year'}
                            </div>
                            <div className="text-[11px] text-[#8C877A] mt-0.5">Highest annual candidate count</div>
                        </CardContent>
                    </Card>

                    <Card className="border border-[#E6E2D6] shadow-xs card-hover bg-white">
                        <CardContent className="p-6 text-center">
                            <div className="w-10 h-10 rounded-lg bg-[#0B3048]/10 text-[#0B3048] mx-auto mb-3 flex items-center justify-center">
                                <Calendar className="w-5 h-5" />
                            </div>
                            <div className="text-2xl sm:text-3xl font-bold font-heading font-mono tabular-nums text-[#0B3048] mb-1">
                                {yearsCount}+ Years
                            </div>
                            <div className="text-xs font-semibold text-[#0B3048]">Consistent Growth</div>
                            <div className="text-[11px] text-[#8C877A] mt-0.5">Dedicated hiring support</div>
                        </CardContent>
                    </Card>

                    <Card className="border border-[#E6E2D6] shadow-xs card-hover bg-white">
                        <CardContent className="p-6 text-center">
                            <div className="w-10 h-10 rounded-lg bg-[#B9F12F]/20 text-[#0B3048] mx-auto mb-3 flex items-center justify-center">
                                <Building2 className="w-5 h-5" />
                            </div>
                            <div className="text-2xl sm:text-3xl font-bold font-heading font-mono tabular-nums text-[#0B3048] mb-1">
                                {partnerCount}+
                            </div>
                            <div className="text-xs font-semibold text-[#0B3048]">Hiring Partners</div>
                            <div className="text-[11px] text-[#8C877A] mt-0.5">Employers &amp; agencies served</div>
                        </CardContent>
                    </Card>
                </div>

                {/* Charts & Breakdown Display (NO company names shown) */}
                <div className="grid lg:grid-cols-12 gap-8 max-w-6xl mx-auto">
                    {/* Yearly Chart */}
                    <div className="lg:col-span-7">
                        <Card className="border border-[#E6E2D6] shadow-xs h-full flex flex-col justify-between bg-white">
                            <CardHeader className="pb-2">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <CardTitle className="text-lg font-heading font-bold text-[#0B3048]">
                                            Year-by-Year Placements Overview
                                        </CardTitle>
                                        <p className="text-xs text-[#8C877A] mt-0.5">
                                            Total candidates successfully placed through active hiring campaigns.
                                        </p>
                                    </div>
                                    <span className="text-xs font-semibold text-[#0B3048] bg-[#B9F12F]/25 px-2.5 py-1 rounded-md border border-[#B9F12F]/40">
                                        Annual Trends
                                    </span>
                                </div>
                            </CardHeader>
                            <CardContent className="pt-2">
                                <YearlyPlacementsChart data={sortedStats} />
                            </CardContent>
                        </Card>
                    </div>

                    {/* Annual Breakdown & Highlights */}
                    <div className="lg:col-span-5 flex flex-col gap-4">
                        <Card className="border border-[#E6E2D6] shadow-xs flex-1 bg-white">
                            <CardHeader className="pb-3">
                                <CardTitle className="text-lg font-heading font-bold text-[#0B3048]">
                                    Annual Placement Volume
                                </CardTitle>
                                <p className="text-xs text-[#8C877A]">
                                    Consistent candidate placement numbers year after year.
                                </p>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {[...sortedStats].reverse().map((stat) => {
                                    const percentOfTotal = Math.round((stat.totalPlaced / totalPlacements) * 100)
                                    return (
                                        <div
                                            key={stat.year}
                                            className="p-3.5 rounded-lg border border-[#E6E2D6] bg-[#F2F0E9]/40 hover:bg-white hover:border-[#0B3048]/30 transition-colors"
                                        >
                                            <div className="flex items-center justify-between mb-1.5">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-heading font-bold text-sm text-[#0B3048]">
                                                        Year {stat.year}
                                                    </span>
                                                    {stat.year === latestYearStat?.year && (
                                                        <span className="text-[10px] font-semibold uppercase bg-[#B9F12F] text-[#0B3048] px-2 py-0.5 rounded-md">
                                                            Current Peak
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="text-sm font-bold text-[#0B3048]">
                                                    {stat.totalPlaced.toLocaleString()} Placements
                                                </span>
                                            </div>
                                            {/* Progress bar */}
                                            <div className="w-full bg-[#E6E2D6] h-2 rounded-full overflow-hidden">
                                                <div
                                                    className="bg-gradient-to-r from-[#0B3048] to-[#B9F12F] h-2 rounded-full"
                                                    style={{ width: `${Math.min(100, Math.max(10, percentOfTotal * 2.5))}%` }}
                                                />
                                            </div>
                                            <div className="flex justify-between items-center text-[11px] text-[#8C877A] mt-1">
                                                <span>Share of total: {percentOfTotal}%</span>
                                                <span>Active candidate applications</span>
                                            </div>
                                        </div>
                                    )
                                })}
                            </CardContent>
                        </Card>

                        <div className="p-4 rounded-xl bg-[#F2F0E9] border border-[#E6E2D6] text-xs text-[#0B3048] flex items-start gap-3">
                            <CheckCircle2 className="w-5 h-5 text-[#0B3048] shrink-0 mt-0.5" />
                            <div>
                                <span className="font-bold block text-sm text-[#0B3048] mb-0.5">
                                    Avg. {averagePerYear.toLocaleString()} Candidates Placed Per Year
                                </span>
                                Our multi-channel recruitment advertising on Instagram, YouTube and LinkedIn continually reaches motivated candidates to fulfill hiring targets.
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}
