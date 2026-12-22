'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatRelativeTime, getStatusColor } from '@/lib/utils'
import ApplicationTimeline from '@/components/ApplicationTimeline'
import ApplicationHistoryModal from '@/components/ApplicationHistoryModal'
import { FileText, Clock, Building2, MapPin, ArrowRight } from 'lucide-react'

export default function CandidateAppliedJobsPage() {
    const [applications, setApplications] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [selectedApp, setSelectedApp] = useState<any | null>(null)
    const [historyModalOpen, setHistoryModalOpen] = useState(false)

    useEffect(() => {
        fetchApplications()
    }, [])

    const fetchApplications = async () => {
        try {
            const res = await fetch('/api/applications', {

            })
            const data = await res.json()
            setApplications(data.applications || [])
        } catch (error) {
            console.error('Failed to fetch applications:', error)
        } finally {
            setLoading(false)
        }
    }

    const openHistory = (app: any) => {
        setSelectedApp(app)
        setHistoryModalOpen(true)
    }

    return (
        <div className="min-h-screen py-8 bg-gray-50/50">
            <div className="container mx-auto px-4">
                <div className="content-container">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                        <div>
                            <h1 className="text-3xl font-heading font-bold text-primary-dark">My Applications</h1>
                            <p className="text-sm text-secondary-dark mt-1">
                                Track the progress and stage history of your job applications.
                            </p>
                        </div>
                        <Link href="/candidate/jobs">
                            <Button className="btn-primary gap-2">
                                Browse Jobs <ArrowRight className="w-4 h-4" />
                            </Button>
                        </Link>
                    </div>

                    {loading ? (
                        <div className="flex items-center justify-center py-16">
                            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#124A59]"></div>
                        </div>
                    ) : applications.length === 0 ? (
                        <Card className="card-modern">
                            <CardContent className="py-16 text-center">
                                <FileText className="w-14 h-14 mx-auto mb-3 text-gray-400" />
                                <h3 className="text-lg font-bold text-gray-800">You haven&apos;t applied to any jobs yet</h3>
                                <p className="text-sm text-gray-500 mb-4 max-w-sm mx-auto">
                                    Explore available career openings on Hirezium and apply with your profile.
                                </p>
                                <Link href="/candidate/jobs">
                                    <Button className="btn-primary">Browse Jobs</Button>
                                </Link>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="space-y-6">
                            {applications.map((app) => (
                                <Card key={app.id} className="card-modern card-hover bg-white border border-gray-200">
                                    <CardHeader className="pb-3">
                                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                            <div>
                                                <CardTitle className="text-xl font-bold text-primary-dark">
                                                    {app.job.title}
                                                </CardTitle>
                                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600 mt-1">
                                                    <span className="flex items-center gap-1 font-medium text-gray-800">
                                                        <Building2 className="w-4 h-4 text-gray-400" />
                                                        {app.job.companyName || app.job.recruiter?.recruiterProfile?.companyName || 'Hirezium Employer'}
                                                    </span>
                                                    {app.job.location && (
                                                        <span className="flex items-center gap-1 text-gray-500">
                                                            <MapPin className="w-4 h-4 text-gray-400" />
                                                            {app.job.location}
                                                        </span>
                                                    )}
                                                    <span className="text-gray-400">•</span>
                                                    <span className="text-gray-500">
                                                        Applied {formatRelativeTime(app.appliedAt)}
                                                    </span>
                                                </div>
                                            </div>
                                            <Badge className={`px-3 py-1 font-semibold ${getStatusColor(app.status)}`}>
                                                {app.status}
                                            </Badge>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        {/* Application Progress Pipeline */}
                                        <div className="pt-2 pb-1 border-t border-gray-100">
                                            <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                                                <span className="font-semibold text-gray-700">Application Pipeline</span>
                                                <span>Current Stage</span>
                                            </div>
                                            <ApplicationTimeline
                                                status={app.status}
                                                appliedAt={app.appliedAt}
                                                updatedAt={app.updatedAt}
                                                selectedAt={app.selectedAt}
                                                variant="stepper"
                                            />
                                        </div>

                                        {/* Scheduled Interviews */}
                                        {Array.isArray(app.interviews) && app.interviews.length > 0 && (
                                            <div className="space-y-2 pt-2 border-t border-gray-100">
                                                <span className="text-xs font-semibold text-[#0B3048] block">Interview Schedule</span>
                                                {app.interviews.map((iv: any) => (
                                                    <div key={iv.id} className="p-2.5 rounded-lg bg-[#FAF9F6] border border-slate-200 text-xs space-y-1">
                                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                                            <span className="font-semibold text-[#061D29]">{iv.roundName} ({iv.mode})</span>
                                                            <Badge variant="outline" className="text-[10px]">{iv.status}</Badge>
                                                        </div>
                                                        <p className="text-slate-600">
                                                            {new Date(iv.interviewDate).toLocaleDateString()} • {iv.startTime}–{iv.endTime} ({iv.timeZone})
                                                        </p>
                                                        {iv.meetingLinkOrLocation && (
                                                            <p className="text-[#0B3048] break-all">{iv.meetingLinkOrLocation}</p>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
                                            <span className="text-xs text-secondary-dark">
                                                Updated {formatRelativeTime(app.updatedAt || app.appliedAt)}
                                            </span>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => openHistory(app)}
                                                    className="gap-1.5 min-h-[40px] text-xs font-semibold text-[#0B3048] border-slate-200 bg-slate-50 hover:bg-slate-100"
                                                >
                                                    <Clock className="w-3.5 h-3.5" />
                                                    View History & Timeline
                                                </Button>
                                                <Link href={`/jobs/${app.job.id}?from=/candidate/applied`}>
                                                    <Button variant="outline" size="sm" className="min-h-[40px] text-xs">
                                                        View Job
                                                    </Button>
                                                </Link>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Application History Modal */}
            <ApplicationHistoryModal
                open={historyModalOpen}
                onClose={() => setHistoryModalOpen(false)}
                application={selectedApp}
                canUpdateStatus={false}
            />
        </div>
    )
}
