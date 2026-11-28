'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatRelativeTime, getStatusColor } from '@/lib/utils'
import ApplicationTimeline from '@/components/ApplicationTimeline'
import ApplicationHistoryModal from '@/components/ApplicationHistoryModal'
import ResumePreviewModal from '@/components/ResumePreviewModal'
import { Clock, Briefcase, Building2, MapPin, ArrowRight, Eye } from 'lucide-react'

export default function AppliedJobsPage() {
    const [applications, setApplications] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [selectedApp, setSelectedApp] = useState<any | null>(null)
    const [historyModalOpen, setHistoryModalOpen] = useState(false)
    const [previewResume, setPreviewResume] = useState<{ url: string | null; publicId?: string | null }>({
        url: null,
        publicId: null,
    })

    useEffect(() => {
        fetchApplications()
    }, [])

    const fetchApplications = async () => {
        const token = localStorage.getItem('token')
        try {
            const res = await fetch('/api/applications', {
                headers: { Authorization: `Bearer ${token}` },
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
        <div className="min-h-screen bg-[#FAF9F6] font-sans pb-16">
            <nav className="gradient-primary text-white border-b border-white/10 shadow-sm sticky top-0 z-50">
                <div className="container mx-auto px-4 py-3 flex items-center justify-between">
                    <Link href="/" className="flex items-center gap-2 hover:opacity-90 transition-opacity">
                        <img src="/icon-transparent.png" alt="Hirezium Logo" className="w-8 h-8 object-contain" />
                        <span className="text-lg font-heading font-bold text-white">Hirezium</span>
                    </Link>
                    <Link href="/candidate/home">
                        <Button variant="ghost" size="sm" className="text-[#F2F0E9] hover:bg-white/10 text-xs">
                            ← Back to Workspace
                        </Button>
                    </Link>
                </div>
            </nav>

            <div className="container mx-auto px-4 py-8 max-w-6xl animate-fade-up">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B3048]">
                            My Applications &amp; History
                        </h1>
                        <p className="text-xs sm:text-sm text-[#4A463B] mt-1">
                            Track the real-time stage progression and history of your submitted applications.
                        </p>
                    </div>
                    <Link href="/jobs">
                        <Button className="bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold text-xs h-9 gap-1.5 shadow-xs transition-all hover:-translate-y-0.5">
                            Browse More Jobs <ArrowRight className="w-4 h-4 text-[#0B3048]" />
                        </Button>
                    </Link>
                </div>

                {loading ? (
                    <div className="text-center py-16">
                        <div className="animate-spin w-8 h-8 border-4 border-[#0B3048] border-t-transparent rounded-full mx-auto mb-3" />
                        <p className="text-[#8C877A] text-sm">Loading your applications...</p>
                    </div>
                ) : applications.length === 0 ? (
                    <Card className="border-[#E6E2D6] bg-white">
                        <CardContent className="py-16 text-center">
                            <Briefcase className="w-12 h-12 text-[#8C877A] mx-auto mb-3" />
                            <h3 className="text-lg font-semibold text-[#0B3048]">You haven&apos;t applied to any jobs yet</h3>
                            <p className="text-xs sm:text-sm text-[#8C877A] mt-1 max-w-sm mx-auto mb-5">
                                Search for matching opportunities across our portal and apply directly.
                            </p>
                            <Link href="/jobs">
                                <Button className="bg-[#0B3048] hover:bg-[#061A27] text-[#F2F0E9] text-xs font-semibold">Browse Active Jobs</Button>
                            </Link>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-6">
                        {applications.map((app) => (
                            <Card key={app.id} className="border border-[#E6E2D6] shadow-xs card-hover bg-white">
                                <CardHeader className="pb-3">
                                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                        <div>
                                            <CardTitle className="text-lg sm:text-xl font-bold text-[#0B3048]">
                                                {app.job.title}
                                            </CardTitle>
                                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#8C877A] mt-1">
                                                <span className="flex items-center gap-1 font-medium text-[#4A463B]">
                                                    <Building2 className="w-3.5 h-3.5 text-[#8C877A]" />
                                                    {app.job.companyName || app.job.recruiter?.recruiterProfile?.companyName || 'Hirezium Employer'}
                                                </span>
                                                <span className="flex items-center gap-1">
                                                    <MapPin className="w-3.5 h-3.5 text-[#8C877A]" />
                                                    {app.job.location}
                                                </span>
                                                <span className="text-gray-300">•</span>
                                                <span>
                                                    Applied {formatRelativeTime(app.appliedAt)}
                                                </span>
                                            </div>
                                        </div>
                                        <Badge className={`px-3 py-1 font-semibold ${getStatusColor(app.status)}`}>
                                            {app.status}
                                        </Badge>
                                    </div>
                                </CardHeader>

                                <CardContent className="pt-2 space-y-4">
                                    {/* Application Progression Pipeline */}
                                    <div className="pt-2 pb-1 border-t border-[#E6E2D6]">
                                        <div className="flex items-center justify-between text-xs text-[#8C877A] mb-1">
                                            <span className="font-semibold text-[#0B3048]">Application Pipeline</span>
                                            <span>Stage Progression</span>
                                        </div>
                                        <ApplicationTimeline
                                            status={app.status}
                                            appliedAt={app.appliedAt}
                                            updatedAt={app.updatedAt}
                                            selectedAt={app.selectedAt}
                                            variant="stepper"
                                        />
                                    </div>

                                    {/* Footer Actions */}
                                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E6E2D6]">
                                        <div className="text-xs text-[#8C877A]">
                                            Application ID: <span className="font-mono text-[#0B3048]">{app.id.substring(0, 10)}...</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {(app.resumeUrl || app.candidate?.candidateProfile?.resumeUrl) && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => setPreviewResume({
                                                        url: app.resumeUrl || app.candidate?.candidateProfile?.resumeUrl,
                                                        publicId: app.resumePublicId || app.candidate?.candidateProfile?.resumePublicId
                                                    })}
                                                    className="gap-1.5 h-8 text-xs font-semibold text-[#0B3048] border-[#E6E2D6] hover:bg-[#F2F0E9]"
                                                >
                                                    <Eye className="w-3.5 h-3.5" />
                                                    View Resume
                                                </Button>
                                            )}
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => openHistory(app)}
                                                className="gap-1.5 h-8 text-xs font-semibold text-[#F2F0E9] bg-[#0B3048] hover:bg-[#061A27] border-none shadow-xs"
                                            >
                                                <Clock className="w-3.5 h-3.5 text-[#B9F12F]" />
                                                View History &amp; Timeline
                                            </Button>
                                            <Link href={`/jobs/${app.job.id}`}>
                                                <Button variant="outline" size="sm" className="h-8 text-xs border-[#E6E2D6] text-[#0B3048] hover:bg-[#F2F0E9]">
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

            {/* Application History Modal */}
            <ApplicationHistoryModal
                open={historyModalOpen}
                onClose={() => setHistoryModalOpen(false)}
                application={selectedApp}
                canUpdateStatus={false}
            />

            {/* Resume Preview Modal */}
            <ResumePreviewModal
                open={!!previewResume.url}
                url={previewResume.url}
                publicId={previewResume.publicId}
                onClose={() => setPreviewResume({ url: null, publicId: null })}
            />
        </div>
    )
}
