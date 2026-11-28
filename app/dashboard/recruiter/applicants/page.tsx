'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getStatusColor } from '@/lib/utils'
import ResumePreviewModal from '@/components/ResumePreviewModal'
import ApplicationTimeline from '@/components/ApplicationTimeline'
import ApplicationHistoryModal from '@/components/ApplicationHistoryModal'
import { Download, X, Clock, Eye, ExternalLink } from 'lucide-react'

export default function ApplicantsPage() {
    const [applications, setApplications] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [selectedJob, setSelectedJob] = useState<string>('all')
    const [jobs, setJobs] = useState<any[]>([])
    const [previewData, setPreviewData] = useState<{ url: string | null; publicId: string | null }>({
        url: null,
        publicId: null
    })
    const [selectedAppForHistory, setSelectedAppForHistory] = useState<any | null>(null)
    const [historyModalOpen, setHistoryModalOpen] = useState(false)
    const [fromDate, setFromDate] = useState<string>('')
    const [toDate, setToDate] = useState<string>('')

    useEffect(() => {
        fetchJobs()
        fetchApplications()
    }, [])

    const fetchJobs = async () => {
        const token = localStorage.getItem('token')
        try {
            const res = await fetch('/api/jobs?mine=true', {
                headers: { Authorization: `Bearer ${token}` },
            })
            const data = await res.json()
            setJobs(data.jobs || [])
        } catch (error) {
            console.error('Failed to fetch jobs:', error)
        }
    }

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

    const updateStatus = async (appId: string, status: string) => {
        const token = localStorage.getItem('token')
        try {
            await fetch(`/api/applications/${appId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ status }),
            })
            fetchApplications()
        } catch (error) {
            alert('Failed to update status')
        }
    }

    const handleExport = async (jobId: string, format: string) => {
        const token = localStorage.getItem('token')
        let exportUrl = `/api/export/applicants/${jobId}?format=${format}&includeFull=true`
        if (fromDate) exportUrl += `&fromDate=${fromDate}`
        if (toDate) exportUrl += `&toDate=${toDate}`

        try {
            const res = await fetch(exportUrl, {
                headers: { Authorization: `Bearer ${token}` },
            })

            const blob = await res.blob()
            const blobUrl = window.URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = blobUrl
            a.download = `applicants.${format === 'pdf' ? 'pdf' : 'xlsx'}`
            a.click()
            window.URL.revokeObjectURL(blobUrl)
        } catch (error) {
            alert('Failed to export data')
        }
    }

    const filteredApplications = applications.filter(app => {
        const matchesJob = selectedJob === 'all' || app.jobId === selectedJob
        const appDate = new Date(app.appliedAt)

        let matchesDate = true
        if (fromDate) {
            matchesDate = matchesDate && appDate >= new Date(fromDate)
        }
        if (toDate) {
            const endToDate = new Date(toDate)
            endToDate.setHours(23, 59, 59, 999)
            matchesDate = matchesDate && appDate <= endToDate
        }

        return matchesJob && matchesDate
    })

    return (
        <div className="min-h-screen bg-[#FAF9F6] font-sans">
            <nav className="gradient-primary text-white border-b border-white/10 shadow-sm sticky top-0 z-50">
                <div className="container mx-auto px-4 py-3 flex items-center justify-between">
                    <Link href="/dashboard/recruiter" className="flex items-center gap-2 hover:opacity-90 transition-opacity">
                        <img src="/icon-transparent.png" alt="Hirezium Logo" className="w-8 h-8 object-contain" />
                        <span className="text-lg font-heading font-bold text-white">Hirezium</span>
                    </Link>
                    <Link href="/dashboard/recruiter">
                        <Button variant="ghost" size="sm" className="text-[#F2F0E9] hover:bg-white/10 text-xs">
                            ← Back to Dashboard
                        </Button>
                    </Link>
                </div>
            </nav>

            <div className="container mx-auto px-4 py-8 max-w-6xl animate-fade-up">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B3048]">Applicant Pipeline</h1>
                        <p className="text-xs sm:text-sm text-[#4A463B] mt-0.5">
                            Manage candidate evaluation stages, audit logs, and resume screening
                        </p>
                    </div>
                    {selectedJob !== 'all' && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Link href={`/dashboard/recruiter/applicants/${selectedJob}/stages`}>
                                <Button size="sm" className="bg-[#B9F12F] text-[#0B3048] hover:bg-[#CCFF33] font-bold text-xs h-9">
                                    Manage Stages
                                </Button>
                            </Link>
                            <Button size="sm" variant="outline" onClick={() => handleExport(selectedJob, 'excel')} className="text-xs h-9 border-[#E6E2D6] text-[#0B3048]">
                                <Download className="w-3.5 h-3.5 mr-1.5 text-[#0B3048]" />
                                Export Excel
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => handleExport(selectedJob, 'pdf')} className="text-xs h-9 border-[#E6E2D6] text-[#0B3048]">
                                <Download className="w-3.5 h-3.5 mr-1.5 text-[#0B3048]" />
                                Export PDF
                            </Button>
                        </div>
                    )}
                </div>

                <Card className="border-[#E6E2D6] shadow-xs p-4 mb-6 bg-white">
                    <div className="flex flex-wrap gap-4 items-end">
                        <div className="flex-1 min-w-[200px]">
                            <Label className="mb-1.5 block text-xs font-semibold text-[#0B3048]">Filter by Job</Label>
                            <Select value={selectedJob} onValueChange={setSelectedJob}>
                                <SelectTrigger className="w-full text-xs border-[#E6E2D6] text-[#0B3048] bg-[#FAF9F6]">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Jobs ({applications.length} Candidates)</SelectItem>
                                    {jobs.map(job => (
                                        <SelectItem key={job.id} value={job.id}>{job.title}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="w-40">
                            <Label className="mb-1.5 block text-xs font-semibold text-[#0B3048]">From Date</Label>
                            <Input
                                type="date"
                                value={fromDate}
                                onChange={(e) => setFromDate(e.target.value)}
                                className="text-xs border-[#E6E2D6] text-[#0B3048] bg-[#FAF9F6] h-10"
                            />
                        </div>

                        <div className="w-40">
                            <Label className="mb-1.5 block text-xs font-semibold text-[#0B3048]">To Date</Label>
                            <Input
                                type="date"
                                value={toDate}
                                onChange={(e) => setToDate(e.target.value)}
                                className="text-xs border-[#E6E2D6] text-[#0B3048] bg-[#FAF9F6] h-10"
                            />
                        </div>

                        {(fromDate || toDate || selectedJob !== 'all') && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    setFromDate('')
                                    setToDate('')
                                    setSelectedJob('all')
                                }}
                                className="text-xs text-[#8C877A] hover:text-[#0B3048]"
                            >
                                <X className="w-3.5 h-3.5 mr-1" />
                                Clear Filters
                            </Button>
                        )}
                    </div>
                </Card>

                {loading ? (
                    <div className="py-20 text-center text-[#8C877A]">
                        <p className="text-sm">Loading applications...</p>
                    </div>
                ) : filteredApplications.length === 0 ? (
                    <Card className="border-[#E6E2D6] bg-white">
                        <CardContent className="py-16 text-center">
                            <p className="text-[#8C877A] text-sm">No applications found matching your selection.</p>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-4">
                        {filteredApplications.map((app) => (
                            <Card key={app.id} className="border-[#E6E2D6] shadow-xs bg-white card-hover">
                                <CardHeader className="p-5">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <CardTitle className="text-base font-bold text-[#0B3048]">
                                                {[app.candidate.candidateProfile?.firstName, app.candidate.candidateProfile?.lastName]
                                                    .filter(Boolean)
                                                    .join(' ') || 'Candidate'}
                                            </CardTitle>
                                            <p className="text-xs text-[#4A463B] mt-0.5">{app.candidate.email}</p>
                                            <p className="text-xs text-[#8C877A] mt-1">Applied for: <strong className="text-[#0B3048]">{app.job.title}</strong></p>
                                        </div>
                                        <Badge className={getStatusColor(app.status)}>{app.status}</Badge>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4 pt-0 pb-5">
                                    {/* Application Progression Pipeline */}
                                    <div className="pt-2 pb-1 border-t border-[#E6E2D6]">
                                        <div className="flex items-center justify-between text-xs text-[#8C877A] mb-1">
                                            <span className="font-semibold text-[#0B3048]">Application Pipeline</span>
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

                                    {/* Actions & Status Control */}
                                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E6E2D6]">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-semibold text-[#0B3048]">Stage:</span>
                                            <Select value={app.status} onValueChange={(value) => updateStatus(app.id, value)}>
                                                <SelectTrigger className="w-44 h-8 text-xs border-[#E6E2D6] text-[#0B3048]">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="NEW">1. Applied (New)</SelectItem>
                                                    <SelectItem value="REVIEWED">2. Under Review</SelectItem>
                                                    <SelectItem value="SHORTLISTED">3. Shortlisted</SelectItem>
                                                    <SelectItem value="INTERVIEW">4. Interview</SelectItem>
                                                    <SelectItem value="SELECTED">5. Selected</SelectItem>
                                                    <SelectItem value="REJECTED">6. Rejected</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => {
                                                    setSelectedAppForHistory(app)
                                                    setHistoryModalOpen(true)
                                                }}
                                                className="h-8 text-xs gap-1.5 font-semibold text-[#F2F0E9] bg-[#0B3048] hover:bg-[#061A27] border-none shadow-xs"
                                            >
                                                <Clock className="w-3.5 h-3.5 text-[#B9F12F]" />
                                                History & Timeline
                                            </Button>

                                            {(app.resumeUrl || app.candidate.candidateProfile?.resumeUrl) && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => setPreviewData({
                                                        url: app.resumeUrl || app.candidate.candidateProfile?.resumeUrl,
                                                        publicId: app.resumePublicId || app.candidate.candidateProfile?.resumePublicId
                                                    })}
                                                    className="h-8 text-xs gap-1.5 font-semibold text-[#0B3048] border-[#E6E2D6] hover:bg-[#F2F0E9]"
                                                >
                                                    <Eye className="w-3.5 h-3.5" />
                                                    View Resume
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>

            <ResumePreviewModal
                url={previewData.url}
                publicId={previewData.publicId}
                onClose={() => setPreviewData({ url: null, publicId: null })}
            />

            <ApplicationHistoryModal
                open={historyModalOpen}
                onClose={() => setHistoryModalOpen(false)}
                application={selectedAppForHistory}
                canUpdateStatus={true}
                onStatusUpdated={fetchApplications}
            />
        </div>
    )
}

