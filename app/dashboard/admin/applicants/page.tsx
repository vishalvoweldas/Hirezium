'use client'

import { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getStatusColor } from '@/lib/utils'
import ResumePreviewModal from '@/components/ResumePreviewModal'
import ApplicationTimeline from '@/components/ApplicationTimeline'
import ApplicationHistoryModal from '@/components/ApplicationHistoryModal'
import ApplicantFiltersBar, { type ApplicantFiltersValue } from '@/components/shared/ApplicantFiltersBar'
import {
    ArrowLeft,
    Search,
    FileSpreadsheet,
    ExternalLink,
    Download,
    Briefcase,
    Filter,
    Loader2,
    Eye,
    Clock
} from 'lucide-react'

function AdminApplicantsContent() {
    const searchParams = useSearchParams()
    const initialJobId = searchParams.get('jobId') || ''

    const [applications, setApplications] = useState<any[]>([])
    const [totalCount, setTotalCount] = useState<number>(0)
    const [availableLocations, setAvailableLocations] = useState<string[]>([])
    const [hasUnspecifiedLocation, setHasUnspecifiedLocation] = useState<boolean>(false)
    const [jobs, setJobs] = useState<any[]>([])
    const [selectedJobId, setSelectedJobId] = useState<string>(initialJobId)
    const [loading, setLoading] = useState(true)
    const [searchTerm, setSearchTerm] = useState('')
    const [filters, setFilters] = useState<ApplicantFiltersValue>({
        status: 'ALL',
        location: 'ALL',
        experience: 'ALL',
        candidateType: 'ALL',
    })
    const [exporting, setExporting] = useState(false)
    const [previewResume, setPreviewResume] = useState<{ url: string | null; publicId?: string | null }>({
        url: null,
        publicId: null,
    })
    const [selectedAppForHistory, setSelectedAppForHistory] = useState<any | null>(null)
    const [historyModalOpen, setHistoryModalOpen] = useState(false)

    useEffect(() => {
        fetchJobs()
    }, [])

    useEffect(() => {
        if (initialJobId) {
            setSelectedJobId(initialJobId)
        }
    }, [initialJobId])

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchApplications()
        }, 200)
        return () => clearTimeout(timer)
    }, [selectedJobId, filters, searchTerm])

    const fetchJobs = async () => {
        try {
            const jobsRes = await fetch('/api/jobs?limit=1000', {

            })
            const jobsData = await jobsRes.json()
            setJobs(jobsData.jobs || [])
        } catch (error) {
            console.error('Failed to fetch jobs:', error)
        }
    }

    const fetchApplications = async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            if (selectedJobId) params.set('jobId', selectedJobId)
            if (filters.status !== 'ALL') params.set('status', filters.status)
            if (filters.location !== 'ALL') params.set('location', filters.location)
            if (filters.experience !== 'ALL') params.set('experience', filters.experience)
            if (filters.candidateType !== 'ALL') params.set('candidateType', filters.candidateType)
            if (searchTerm.trim()) params.set('search', searchTerm.trim())

            const appsRes = await fetch(`/api/applications?${params.toString()}`, {

            })
            const appsData = await appsRes.json()

            setApplications(appsData.applications || [])
            setTotalCount(appsData.totalCount ?? (appsData.applications?.length || 0))
            setAvailableLocations(appsData.availableLocations || [])
            setHasUnspecifiedLocation(Boolean(appsData.hasUnspecifiedLocation))
        } catch (error) {
            console.error('Failed to fetch applications:', error)
        } finally {
            setLoading(false)
        }
    }

    const fetchAllData = () => {
        fetchApplications()
        fetchJobs()
    }

    const resetAllFilters = () => {
        setSelectedJobId('')
        setSearchTerm('')
        setFilters({
            status: 'ALL',
            location: 'ALL',
            experience: 'ALL',
            candidateType: 'ALL',
        })
    }

    const updateStatus = async (appId: string, status: string) => {
        try {
            const res = await fetch(`/api/applications/${appId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ status }),
            })
            if (!res.ok) {
                const err = await res.json()
                throw new Error(err.error || 'Failed to update status')
            }
            fetchAllData()
        } catch (error: any) {
            alert(error.message || 'Failed to update status')
        }
    }

    // Filtering is now performed directly at the backend/database level
    const filteredApplications = applications

    // Selected job object
    const selectedJob = jobs.find((j) => j.id === selectedJobId)

    // Export handler
    const handleExportExcel = async (jobIdToExport?: string) => {
        setExporting(true)
        const targetJobId = jobIdToExport !== undefined ? jobIdToExport : selectedJobId

        try {
            const applicationIds = (jobIdToExport === undefined || jobIdToExport === selectedJobId)
                ? filteredApplications.map((a) => a.id)
                : undefined

            const res = await fetch('/api/admin/reports/export', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    jobId: targetJobId || undefined,
                    applicationIds,
                }),
            })

            if (!res.ok) {
                const errData = await res.json()
                throw new Error(errData.error || 'Failed to export applications')
            }

            const targetJobObj = jobs.find((j) => j.id === targetJobId)
            const label = targetJobObj ? targetJobObj.title.replace(/[^a-zA-Z0-9_-]/g, '_') : 'All_Jobs'

            const blob = await res.blob()
            const url = window.URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `Hirezium_Applications_${label}_${new Date().toISOString().split('T')[0]}.xlsx`
            document.body.appendChild(a)
            a.click()
            a.remove()
            window.URL.revokeObjectURL(url)
        } catch (err: any) {
            alert(err.message || 'Error exporting applications')
        } finally {
            setExporting(false)
        }
    }

    return (
        <div className="min-h-screen bg-[#FAF9F6] font-sans">
            {/* Top Navbar */}
            <nav className="gradient-primary text-white border-b border-white/10 shadow-sm sticky top-0 z-50">
                <div className="container mx-auto px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Link href="/dashboard/admin" className="flex items-center gap-1.5 text-[#F2F0E9]/80 hover:text-white text-xs font-medium transition-colors">
                            <ArrowLeft className="w-4 h-4" />
                            <span>Dashboard</span>
                        </Link>
                        <span className="text-white/30">|</span>
                        <span className="text-base sm:text-lg font-heading font-bold text-white">System-Wide Applicants</span>
                    </div>

                    <div className="flex items-center gap-2">
                        {/* Direct Export Button */}
                        <Button
                            size="sm"
                            disabled={exporting || applications.length === 0}
                            onClick={() => handleExportExcel(selectedJobId)}
                            className="bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold text-xs shadow-xs transition-all hover:-translate-y-0.5"
                        >
                            {exporting ? (
                                <>
                                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                                    Exporting...
                                </>
                            ) : (
                                <>
                                    <Download className="w-3.5 h-3.5 mr-1.5 text-[#0B3048]" />
                                    {selectedJob ? `Export "${selectedJob.title.substring(0, 18)}..."` : 'Export All (.xlsx)'}
                                </>
                            )}
                        </Button>

                        <Link href="/dashboard/admin/campaigns">
                            <Button size="sm" variant="outline" className="bg-white/10 hover:bg-white/15 text-[#F2F0E9] border-white/20 text-xs font-semibold">
                                <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5 text-[#B9F12F]" />
                                Campaign Hub
                            </Button>
                        </Link>
                    </div>
                </div>
            </nav>

            <div className="container mx-auto px-4 py-8 max-w-6xl animate-fade-up">
                {/* Header & Controls Bar */}
                <div className="mb-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B3048]">
                                View Applications
                            </h1>
                            <p className="text-xs sm:text-sm text-[#4A463B] mt-1">
                                Showing <strong>{filteredApplications.length}</strong> of {totalCount} total applications
                                {selectedJob && (
                                    <span className="ml-1 text-[#0B3048] font-medium">
                                        for <strong>{selectedJob.title}</strong>
                                    </span>
                                )}
                            </p>
                        </div>
                    </div>

                    {/* Filter and Dropdowns Bar */}
                    <Card className="border-[#E6E2D6] shadow-xs p-4 bg-white">
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                            {/* Job Selection Dropdown */}
                            <div className="md:col-span-5 space-y-1.5">
                                <Label htmlFor="jobDropdown" className="text-xs font-semibold text-[#0B3048] flex items-center gap-1.5">
                                    <Briefcase className="w-3.5 h-3.5 text-[#0B3048]" />
                                    Select Job Opening:
                                </Label>
                                <select
                                    id="jobDropdown"
                                    value={selectedJobId}
                                    onChange={(e) => setSelectedJobId(e.target.value)}
                                    className="w-full h-10 px-3 rounded-lg border border-[#E6E2D6] text-xs bg-[#FAF9F6] font-medium text-[#0B3048] focus:outline-none focus:ring-2 focus:ring-[#0B3048]"
                                >
                                    <option value="">All Job Openings ({applications.length} Applications)</option>
                                    {jobs.map((job) => {
                                        const count = applications.filter((a) => a.jobId === job.id).length
                                        return (
                                            <option key={job.id} value={job.id}>
                                                {job.title} — ({count} {count === 1 ? 'applicant' : 'applicants'})
                                            </option>
                                        )
                                    })}
                                </select>
                            </div>

                            {/* Search Input */}
                            <div className="md:col-span-4 space-y-1.5">
                                <Label htmlFor="candidateSearch" className="text-xs font-semibold text-[#0B3048] flex items-center gap-1.5">
                                    <Search className="w-3.5 h-3.5 text-[#0B3048]" />
                                    Search Candidates:
                                </Label>
                                <Input
                                    id="candidateSearch"
                                    placeholder="Search candidate name, email, phone..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="h-10 text-xs bg-[#FAF9F6] border-[#E6E2D6] text-[#0B3048]"
                                />
                            </div>

                            {/* Export Specific Job Action */}
                            <div className="md:col-span-3">
                                <Button
                                    type="button"
                                    disabled={exporting || filteredApplications.length === 0}
                                    onClick={() => handleExportExcel(selectedJobId)}
                                    className="w-full h-10 bg-[#0B3048] hover:bg-[#061A27] text-[#F2F0E9] font-semibold text-xs shadow-xs transition-all"
                                >
                                    {exporting ? (
                                        <>
                                            <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                                            Exporting...
                                        </>
                                    ) : (
                                        <>
                                            <Download className="w-3.5 h-3.5 mr-1.5 text-[#B9F12F]" />
                                            {selectedJobId ? 'Export This Job' : 'Export Current List'}
                                        </>
                                    )}
                                </Button>
                            </div>
                        </div>

                        {/* Advanced Backend Filters */}
                        <ApplicantFiltersBar
                            filters={filters}
                            onChange={(next) => setFilters((prev) => ({ ...prev, ...next }))}
                            onReset={resetAllFilters}
                            availableLocations={availableLocations}
                            hasUnspecifiedLocation={hasUnspecifiedLocation}
                            extraActiveChips={[
                                ...(selectedJobId
                                    ? [{
                                        key: 'job',
                                        label: `Job: ${selectedJob?.title || selectedJobId}`,
                                        onClear: () => setSelectedJobId(''),
                                    }]
                                    : []),
                                ...(searchTerm.trim()
                                    ? [{
                                        key: 'search',
                                        label: `Search: "${searchTerm.trim()}"`,
                                        onClear: () => setSearchTerm(''),
                                    }]
                                    : []),
                            ]}
                        />
                    </Card>
                </div>

                {/* Applications List */}
                {loading ? (
                    <div className="py-20 text-center text-gray-500">
                        <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary-dark mb-2" />
                        <p className="text-sm">Loading applications...</p>
                    </div>
                ) : filteredApplications.length === 0 ? (
                    <Card>
                        <CardContent className="py-16 text-center">
                            <Briefcase className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                            <h3 className="text-base font-semibold text-gray-700">No applications match your criteria</h3>
                            <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                                {searchTerm
                                    ? `No candidates found matching "${searchTerm}". Try adjusting your search term or select "All Job Openings".`
                                    : 'There are currently no candidate applications for this selection.'}
                            </p>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={resetAllFilters}
                                className="mt-4 text-xs"
                            >
                                Reset All Filters
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-4">
                        {filteredApplications.map((app) => {
                            const candidateName = [
                                app.candidate?.candidateProfile?.firstName,
                                app.candidate?.candidateProfile?.lastName,
                            ].filter(Boolean).join(' ') || app.candidate?.email?.split('@')[0] || 'Candidate'

                            const companyName = app.job?.recruiter?.recruiterProfile?.companyName || 'Hirezium Employer'
                            const resumeLink = app.resumeUrl || app.candidate?.candidateProfile?.resumeUrl

                            return (
                                <Card key={app.id} className="shadow-xs hover:border-[#0B3048]/30 transition-all bg-white border-[#E6E2D6] card-hover">
                                    <CardHeader className="p-5">
                                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <CardTitle className="text-base font-bold text-[#0B3048]">
                                                        {candidateName}
                                                    </CardTitle>
                                                    {app.utmSource && (
                                                        <Badge variant="secondary" className="text-[10px] bg-[#F2F0E9] text-[#0B3048] font-medium border-[#E6E2D6]">
                                                            Source: {app.utmSource}
                                                        </Badge>
                                                    )}
                                                </div>

                                                <p className="text-xs text-[#4A463B]">
                                                    {app.candidate?.email} • {app.candidate?.candidateProfile?.phone || 'No phone'}
                                                    {app.candidate?.candidateProfile?.location && ` • ${app.candidate.candidateProfile.location}`}
                                                </p>

                                                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#8C877A] pt-1">
                                                    <span>Role: <strong className="text-[#0B3048]">{app.job?.title}</strong></span>
                                                    <span>Company: <strong className="text-[#0B3048]">{companyName}</strong></span>
                                                    <span>Applied On: {new Date(app.appliedAt).toLocaleDateString()}</span>
                                                    {Number(app.candidate?.candidateProfile?.experience) > 0 && (
                                                        <span>Exp: <strong>{app.candidate?.candidateProfile?.experience} Yrs</strong></span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="shrink-0">
                                                <Badge className={getStatusColor(app.status)}>{app.status}</Badge>
                                            </div>
                                        </div>
                                    </CardHeader>

                                    {/* Application Progression Pipeline & Controls */}
                                    <CardContent className="space-y-4 pt-0 pb-5">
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

                                                {resumeLink && (
                                                    <div className="flex items-center gap-1">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => setPreviewResume({
                                                                url: resumeLink,
                                                                publicId: app.resumePublicId || app.candidate?.candidateProfile?.resumePublicId
                                                            })}
                                                            className="h-8 text-xs gap-1.5 font-semibold text-[#0B3048] border-[#E6E2D6] hover:bg-[#F2F0E9]"
                                                        >
                                                            <Eye className="w-3.5 h-3.5" />
                                                            View Resume
                                                        </Button>
                                                        <a
                                                            href={`/api/resume/view?url=${encodeURIComponent(resumeLink)}`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            title="Open in new tab"
                                                            className="p-1.5 text-[#8C877A] hover:text-[#0B3048] hover:bg-[#F2F0E9] rounded-md transition-colors"
                                                        >
                                                            <ExternalLink className="w-3.5 h-3.5" />
                                                        </a>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            )
                        })}
                    </div>
                )}
            </div>

            {/* Resume Preview Modal */}
            <ResumePreviewModal
                open={!!previewResume.url}
                url={previewResume.url}
                publicId={previewResume.publicId}
                onClose={() => setPreviewResume({ url: null, publicId: null })}
            />

            {/* Application History Modal */}
            <ApplicationHistoryModal
                open={historyModalOpen}
                onClose={() => setHistoryModalOpen(false)}
                application={selectedAppForHistory}
                canUpdateStatus={true}
                onStatusUpdated={fetchAllData}
            />
        </div>
    )
}

export default function AdminApplicantsPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-gray-50 p-8 text-center text-gray-500">Loading applicants...</div>}>
            <AdminApplicantsContent />
        </Suspense>
    )
}
