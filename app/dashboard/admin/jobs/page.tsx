'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import {
    Trash2,
    Eye,
    Pencil,
    Users,
    Search,
    MapPin,
    Briefcase,
    Building2,
    Calendar,
    ArrowLeft,
    CheckCircle2,
    X,
    Filter,
    XCircle,
    Archive,
    RotateCcw,
} from 'lucide-react'

interface JobItem {
    id: string
    title: string
    description: string
    location: string
    jobType: string
    workMode: string
    experience: string
    skills: string[]
    salary?: string | null
    isActive: boolean
    deadline?: string | null
    archivedAt?: string | null
    effectiveStatus?: 'ACTIVE' | 'CLOSED' | 'CLOSED_DEADLINE' | 'ARCHIVED'
    companyName?: string | null
    companyLogo?: string | null
    createdAt: string
    applicantCount?: number
    _count?: {
        applications: number
    }
}

export default function AdminJobsPage() {
    const [jobs, setJobs] = useState<JobItem[]>([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')
    const [selectedJobId, setSelectedJobId] = useState<string>('ALL')
    const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'CLOSED' | 'CLOSED_DEADLINE' | 'ARCHIVED'>('ALL')

    // Edit modal state
    const [editingJob, setEditingJob] = useState<JobItem | null>(null)
    const [editOpen, setEditOpen] = useState(false)
    const [editSaving, setEditSaving] = useState(false)
    const [newSkill, setNewSkill] = useState('')
    const [editFormData, setEditFormData] = useState({
        title: '',
        description: '',
        location: '',
        jobType: 'FULL_TIME',
        workMode: 'ON_SITE',
        experience: '',
        skills: [] as string[],
        salary: '',
        deadline: '',
        isActive: true,
    })

    useEffect(() => {
        fetchJobs()
    }, [])

    const fetchJobs = async () => {
        try {
            const res = await fetch('/api/jobs?includeInactive=true&limit=1000', {

            })
            const data = await res.json()
            setJobs(data.jobs || [])
        } catch (error) {
            console.error('Failed to fetch jobs:', error)
        } finally {
            setLoading(false)
        }
    }

    const handleUpdateJobState = async (
        jobId: string,
        payload: { isActive?: boolean; archivedAt?: string | null },
        confirmMsg?: string
    ) => {
        if (confirmMsg && !confirm(confirmMsg)) return
        try {
            const res = await fetch(`/api/jobs/${jobId}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
            })
            if (!res.ok) {
                const err = await res.json().catch(() => ({}))
                alert(err.error || 'Failed to update job status')
                return
            }
            fetchJobs()
        } catch {
            alert('Failed to update job status')
        }
    }

    const handleDelete = async (jobId: string) => {
        if (!confirm('Are you sure you want to delete this job? This will also remove associated applications.')) return

        try {
            const res = await fetch(`/api/jobs/${jobId}`, {
                method: 'DELETE',

            })
            if (res.ok) {
                setJobs(prev => prev.filter(j => j.id !== jobId))
                if (selectedJobId === jobId) setSelectedJobId('ALL')
            } else {
                const data = await res.json()
                alert(data.error || 'Failed to delete job')
            }
        } catch (error) {
            alert('Failed to delete job')
        }
    }

    const openEditModal = (job: JobItem) => {
        setEditingJob(job)
        setEditFormData({
            title: job.title || '',
            description: job.description || '',
            location: job.location || '',
            jobType: job.jobType || 'FULL_TIME',
            workMode: job.workMode || 'ON_SITE',
            experience: job.experience || '',
            skills: job.skills && Array.isArray(job.skills) ? [...job.skills] : [],
            salary: job.salary || '',
            deadline: job.deadline ? new Date(job.deadline).toISOString().split('T')[0] : '',
            isActive: job.isActive !== undefined ? job.isActive : true,
        })
        setNewSkill('')
        setEditOpen(true)
    }

    const handleAddSkill = () => {
        const trimmed = newSkill.trim()
        if (trimmed && !editFormData.skills.includes(trimmed)) {
            setEditFormData({ ...editFormData, skills: [...editFormData.skills, trimmed] })
            setNewSkill('')
        }
    }

    const handleRemoveSkill = (skillToRemove: string) => {
        setEditFormData({
            ...editFormData,
            skills: editFormData.skills.filter(s => s !== skillToRemove),
        })
    }

    const handleSaveJob = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!editingJob) return

        if (editFormData.description.trim().length < 50) {
            alert('Job description must be at least 50 characters long.')
            return
        }

        if (editFormData.skills.length === 0) {
            alert('Please add at least one required skill.')
            return
        }

        setEditSaving(true)

        try {
            const payload = {
                title: editFormData.title,
                description: editFormData.description,
                location: editFormData.location,
                jobType: editFormData.jobType,
                workMode: editFormData.workMode,
                experience: editFormData.experience,
                skills: editFormData.skills,
                salary: editFormData.salary || undefined,
                deadline: editFormData.deadline || '',
                isActive: editFormData.isActive,
            }

            const res = await fetch(`/api/jobs/${editingJob.id}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
            })

            const data = await res.json()

            if (res.ok) {
                // Update local job state
                setJobs(prev =>
                    prev.map(j =>
                        j.id === editingJob.id
                            ? {
                                  ...j,
                                  ...editFormData,
                                  deadline: editFormData.deadline || null,
                              }
                            : j
                    )
                )
                setEditOpen(false)
                setEditingJob(null)
            } else {
                alert(data.error || 'Failed to update job')
            }
        } catch (error) {
            console.error('Update job error:', error)
            alert('Failed to update job due to a network or server error')
        } finally {
            setEditSaving(false)
        }
    }

    // Filter jobs
    const filteredJobs = useMemo(() => {
        return jobs.filter(job => {
            // Dropdown filter
            if (selectedJobId !== 'ALL' && job.id !== selectedJobId) {
                return false
            }

            // Status filter (respects archivedAt and deadline expiration)
            const eff = job.effectiveStatus || (job.archivedAt ? 'ARCHIVED' : !job.isActive ? 'CLOSED' : 'ACTIVE')
            if (statusFilter === 'ACTIVE' && eff !== 'ACTIVE') return false
            if (statusFilter === 'CLOSED' && eff !== 'CLOSED' && eff !== 'CLOSED_DEADLINE') return false
            if (statusFilter === 'CLOSED_DEADLINE' && eff !== 'CLOSED_DEADLINE') return false
            if (statusFilter === 'ARCHIVED' && eff !== 'ARCHIVED') return false

            // Text search
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase()
                const matchesTitle = job.title?.toLowerCase().includes(q)
                const matchesCompany = job.companyName?.toLowerCase().includes(q)
                const matchesLocation = job.location?.toLowerCase().includes(q)
                const matchesSkills = job.skills?.some(s => s.toLowerCase().includes(q))
                return matchesTitle || matchesCompany || matchesLocation || matchesSkills
            }

            return true
        })
    }, [jobs, selectedJobId, statusFilter, searchQuery])

    return (
        <div className="min-h-screen bg-gray-50 pb-16">
            {/* Header */}
            <nav className="gradient-primary text-white shadow-sm">
                <div className="container mx-auto px-4 py-4 flex items-center justify-between">
                    <Link href="/dashboard/admin" className="flex items-center gap-0 text-lg md:text-2xl font-heading font-bold">
                        <img src="/icon-transparent.png" alt="Hirezium Logo" className="w-12 h-12 md:w-16 md:h-16 object-contain" />
                        <span>Hirezium Admin</span>
                    </Link>
                    <Link href="/dashboard/admin">
                        <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 gap-1.5">
                            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
                        </Button>
                    </Link>
                </div>
            </nav>

            <div className="container mx-auto px-4 py-8">
                {/* Page Title & Navigation */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-heading font-bold text-gray-900">
                            Manage All Jobs
                        </h1>
                        <p className="text-sm text-gray-600 mt-1">
                            Review, search, edit details, or manage applicants for all portal job postings.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Link href="/dashboard/admin/applicants">
                            <Button variant="outline" className="gap-2">
                                <Users className="w-4 h-4 text-emerald-600" />
                                View All Applicants
                            </Button>
                        </Link>
                    </div>
                </div>

                {/* Filters & Controls */}
                <Card className="mb-6 shadow-sm border-gray-200">
                    <CardContent className="pt-6">
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                            {/* Job Selection Dropdown */}
                            <div className="md:col-span-5">
                                <Label htmlFor="job-select" className="text-xs font-semibold text-gray-700 uppercase tracking-wide block mb-1.5">
                                    Select Specific Job
                                </Label>
                                <select
                                    id="job-select"
                                    value={selectedJobId}
                                    onChange={(e) => setSelectedJobId(e.target.value)}
                                    className="w-full h-10 px-3 rounded-md border border-gray-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#124A59] focus:border-transparent"
                                >
                                    <option value="ALL">All Jobs ({jobs.length})</option>
                                    {jobs.map(job => (
                                        <option key={job.id} value={job.id}>
                                            {job.title} {job.companyName ? `• ${job.companyName}` : ''} ({job.applicantCount || job._count?.applications || 0} applicants)
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Search Box */}
                            <div className="md:col-span-4">
                                <Label htmlFor="search-input" className="text-xs font-semibold text-gray-700 uppercase tracking-wide block mb-1.5">
                                    Search Jobs
                                </Label>
                                <div className="relative">
                                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <Input
                                        id="search-input"
                                        type="text"
                                        placeholder="Search by title, location, skills..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-9 h-10 text-sm"
                                    />
                                    {searchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setSearchQuery('')}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Status Filter */}
                            <div className="md:col-span-3">
                                <Label htmlFor="status-filter" className="text-xs font-semibold text-gray-700 uppercase tracking-wide block mb-1.5">
                                    Status
                                </Label>
                                <select
                                    id="status-filter"
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value as any)}
                                    className="w-full h-10 px-3 rounded-md border border-gray-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#124A59] focus:border-transparent"
                                >
                                    <option value="ALL">All Statuses</option>
                                    <option value="ACTIVE">Active Only</option>
                                    <option value="CLOSED">Closed Only</option>
                                    <option value="CLOSED_DEADLINE">Deadline Expired</option>
                                    <option value="ARCHIVED">Archived Only</option>
                                </select>
                            </div>
                        </div>

                        {/* Filter Summary Bar */}
                        <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between text-xs text-gray-600 gap-2">
                            <span>
                                Showing <strong className="text-gray-900">{filteredJobs.length}</strong> of <strong className="text-gray-900">{jobs.length}</strong> total jobs
                            </span>
                            {(selectedJobId !== 'ALL' || searchQuery || statusFilter !== 'ALL') && (
                                <button
                                    onClick={() => {
                                        setSelectedJobId('ALL')
                                        setSearchQuery('')
                                        setStatusFilter('ALL')
                                    }}
                                    className="text-teal-700 hover:underline font-medium"
                                >
                                    Clear all filters
                                </button>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Jobs List */}
                {loading ? (
                    <div className="text-center py-16">
                        <div className="animate-spin w-8 h-8 border-4 border-[#124A59] border-t-transparent rounded-full mx-auto mb-3" />
                        <p className="text-gray-600 text-sm">Loading jobs catalog...</p>
                    </div>
                ) : filteredJobs.length === 0 ? (
                    <Card className="border-dashed border-2">
                        <CardContent className="py-16 text-center">
                            <Briefcase className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                            <h3 className="text-lg font-semibold text-gray-800">No jobs match your criteria</h3>
                            <p className="text-sm text-gray-500 mt-1 max-w-sm mx-auto">
                                Try adjusting your selected job dropdown or clearing the search query.
                            </p>
                            <Button
                                variant="outline"
                                size="sm"
                                className="mt-4"
                                onClick={() => {
                                    setSelectedJobId('ALL')
                                    setSearchQuery('')
                                    setStatusFilter('ALL')
                                }}
                            >
                                Reset Filters
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-4">
                        {filteredJobs.map((job) => {
                            const applicants = job.applicantCount ?? job._count?.applications ?? 0
                            return (
                                <Card key={job.id} className="hover:shadow-md transition-shadow duration-200 border-gray-200">
                                    <CardHeader className="pb-3">
                                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                                            <div>
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <CardTitle className="text-xl font-bold text-gray-900">
                                                        {job.title}
                                                    </CardTitle>
                                                    <Badge variant={job.isActive ? 'default' : 'secondary'} className={job.isActive ? 'bg-emerald-600' : 'bg-gray-500'}>
                                                        {job.isActive ? 'Active' : 'Closed'}
                                                    </Badge>
                                                    <Badge variant="outline" className="text-xs">
                                                        {job.jobType.replace('_', ' ')}
                                                    </Badge>
                                                    <Badge variant="outline" className="text-xs">
                                                        {job.workMode.replace('_', ' ')}
                                                    </Badge>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-sm text-gray-600 mt-2">
                                                    <span className="flex items-center gap-1 font-medium text-gray-800">
                                                        <Building2 className="w-4 h-4 text-gray-500" />
                                                        {job.companyName || 'Hirezium Client'}
                                                    </span>
                                                    <span className="flex items-center gap-1">
                                                        <MapPin className="w-4 h-4 text-gray-400" />
                                                        {job.location}
                                                    </span>
                                                    {job.salary && (
                                                        <span className="text-emerald-700 font-medium">
                                                            {job.salary}
                                                        </span>
                                                    )}
                                                    <span className="text-gray-500">
                                                        Exp: {job.experience}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 self-start">
                                                <Link href={`/dashboard/admin/applicants?jobId=${job.id}`}>
                                                    <Badge
                                                        variant="secondary"
                                                        className="px-3 py-1 cursor-pointer hover:bg-teal-100 hover:text-teal-900 transition-colors gap-1.5 text-xs font-semibold"
                                                    >
                                                        <Users className="w-3.5 h-3.5 text-teal-700" />
                                                        {applicants} Applicants
                                                    </Badge>
                                                </Link>
                                            </div>
                                        </div>
                                    </CardHeader>

                                    <CardContent className="pt-0">
                                        {/* Skills tags */}
                                        {job.skills && job.skills.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 mb-4">
                                                {job.skills.slice(0, 8).map((skill, idx) => (
                                                    <span
                                                        key={idx}
                                                        className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-700"
                                                    >
                                                        {skill}
                                                    </span>
                                                ))}
                                                {job.skills.length > 8 && (
                                                    <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-500">
                                                        +{job.skills.length - 8} more
                                                    </span>
                                                )}
                                            </div>
                                        )}

                                        {/* Actions footer */}
                                        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
                                            <div className="text-xs text-gray-500 flex items-center gap-1">
                                                <Calendar className="w-3.5 h-3.5" />
                                                Posted {new Date(job.createdAt).toLocaleDateString()}
                                                {job.deadline && (
                                                    <span className="ml-2 text-amber-700 font-medium">
                                                        • Deadline: {new Date(job.deadline).toLocaleDateString()}
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <Link href={`/jobs/${job.id}`} target="_blank">
                                                    <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs">
                                                        <Eye className="w-3.5 h-3.5" />
                                                        Public View
                                                    </Button>
                                                </Link>

                                                <Button
                                                    variant="default"
                                                    size="sm"
                                                    onClick={() => openEditModal(job)}
                                                    className="gap-1.5 h-8 text-xs bg-[#124A59] hover:bg-[#0e3b47] text-white"
                                                >
                                                    <Pencil className="w-3.5 h-3.5" />
                                                    Edit Job
                                                </Button>

                                                <Link href={`/dashboard/admin/applicants?jobId=${job.id}`}>
                                                    <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs border-teal-600 text-teal-700 hover:bg-teal-50">
                                                        <Users className="w-3.5 h-3.5" />
                                                        Applicants ({applicants})
                                                    </Button>
                                                </Link>

                                                {!job.archivedAt && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() =>
                                                            handleUpdateJobState(
                                                                job.id,
                                                                { isActive: !job.isActive },
                                                                job.isActive ? 'Close this job and stop accepting applications?' : undefined
                                                            )
                                                        }
                                                        className="gap-1.5 h-8 text-xs"
                                                    >
                                                        {job.isActive ? <XCircle className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                                                        {job.isActive ? 'Close Job' : 'Reopen'}
                                                    </Button>
                                                )}

                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() =>
                                                        handleUpdateJobState(
                                                            job.id,
                                                            job.archivedAt
                                                                ? { archivedAt: null, isActive: true }
                                                                : { archivedAt: new Date().toISOString() },
                                                            job.archivedAt ? undefined : 'Archive this job? It will be hidden from candidates and stop accepting applications.'
                                                        )
                                                    }
                                                    className="gap-1.5 h-8 text-xs"
                                                >
                                                    <Archive className="w-3.5 h-3.5" />
                                                    {job.archivedAt ? 'Unarchive' : 'Archive'}
                                                </Button>

                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => handleDelete(job.id)}
                                                    className="gap-1.5 h-8 text-xs text-red-600 hover:bg-red-50 hover:text-red-700 border-red-200"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                    Delete
                                                </Button>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            )
                        })}
                    </div>
                )}
            </div>

            {/* Edit Job Dialog */}
            <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-bold flex items-center gap-2">
                            <Pencil className="w-5 h-5 text-[#124A59]" />
                            Edit Job Posting
                        </DialogTitle>
                        <DialogDescription>
                            Update the job details, requirements, work mode, or toggle active/closed status.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSaveJob} className="space-y-4 pt-2">
                        {/* Title & Status */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-2">
                                <Label htmlFor="edit-title" className="text-xs font-semibold">Job Title *</Label>
                                <Input
                                    id="edit-title"
                                    required
                                    value={editFormData.title}
                                    onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                                    placeholder="e.g. Senior Frontend Engineer"
                                    className="mt-1"
                                />
                            </div>
                            <div>
                                <Label htmlFor="edit-status" className="text-xs font-semibold">Status *</Label>
                                <select
                                    id="edit-status"
                                    value={editFormData.isActive ? 'active' : 'closed'}
                                    onChange={(e) => setEditFormData({ ...editFormData, isActive: e.target.value === 'active' })}
                                    className="w-full h-10 px-3 mt-1 rounded-md border border-gray-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#124A59]"
                                >
                                    <option value="active">Active (Open)</option>
                                    <option value="closed">Closed</option>
                                </select>
                            </div>
                        </div>

                        {/* Location, Job Type, Work Mode */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                                <Label htmlFor="edit-location" className="text-xs font-semibold">Location *</Label>
                                <Input
                                    id="edit-location"
                                    required
                                    value={editFormData.location}
                                    onChange={(e) => setEditFormData({ ...editFormData, location: e.target.value })}
                                    placeholder="e.g. Bangalore, India"
                                    className="mt-1"
                                />
                            </div>
                            <div>
                                <Label htmlFor="edit-jobType" className="text-xs font-semibold">Job Type *</Label>
                                <select
                                    id="edit-jobType"
                                    value={editFormData.jobType}
                                    onChange={(e) => setEditFormData({ ...editFormData, jobType: e.target.value })}
                                    className="w-full h-10 px-3 mt-1 rounded-md border border-gray-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#124A59]"
                                >
                                    <option value="FULL_TIME">Full Time</option>
                                    <option value="PART_TIME">Part Time</option>
                                    <option value="CONTRACT">Contract</option>
                                    <option value="INTERNSHIP">Internship</option>
                                </select>
                            </div>
                            <div>
                                <Label htmlFor="edit-workMode" className="text-xs font-semibold">Work Mode *</Label>
                                <select
                                    id="edit-workMode"
                                    value={editFormData.workMode}
                                    onChange={(e) => setEditFormData({ ...editFormData, workMode: e.target.value })}
                                    className="w-full h-10 px-3 mt-1 rounded-md border border-gray-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#124A59]"
                                >
                                    <option value="ON_SITE">On-site</option>
                                    <option value="REMOTE">Remote</option>
                                    <option value="HYBRID">Hybrid</option>
                                </select>
                            </div>
                        </div>

                        {/* Experience, Salary, Deadline */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                                <Label htmlFor="edit-experience" className="text-xs font-semibold">Experience *</Label>
                                <Input
                                    id="edit-experience"
                                    required
                                    value={editFormData.experience}
                                    onChange={(e) => setEditFormData({ ...editFormData, experience: e.target.value })}
                                    placeholder="e.g. 2-5 years"
                                    className="mt-1"
                                />
                            </div>
                            <div>
                                <Label htmlFor="edit-salary" className="text-xs font-semibold">Salary Range</Label>
                                <Input
                                    id="edit-salary"
                                    value={editFormData.salary}
                                    onChange={(e) => setEditFormData({ ...editFormData, salary: e.target.value })}
                                    placeholder="e.g. ₹6 - ₹10 LPA"
                                    className="mt-1"
                                />
                            </div>
                            <div>
                                <Label htmlFor="edit-deadline" className="text-xs font-semibold">Deadline</Label>
                                <Input
                                    id="edit-deadline"
                                    type="date"
                                    value={editFormData.deadline}
                                    onChange={(e) => setEditFormData({ ...editFormData, deadline: e.target.value })}
                                    className="mt-1"
                                />
                            </div>
                        </div>

                        {/* Skills */}
                        <div>
                            <Label className="text-xs font-semibold">Required Skills *</Label>
                            <div className="flex gap-2 mt-1">
                                <Input
                                    value={newSkill}
                                    onChange={(e) => setNewSkill(e.target.value)}
                                    placeholder="Type a skill and click Add (e.g. React, Node.js)"
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault()
                                            handleAddSkill()
                                        }
                                    }}
                                />
                                <Button type="button" onClick={handleAddSkill} variant="secondary">
                                    Add
                                </Button>
                            </div>
                            <div className="flex flex-wrap gap-1.5 mt-2">
                                {editFormData.skills.map((skill, index) => (
                                    <Badge key={index} variant="secondary" className="gap-1 py-1 px-2.5">
                                        {skill}
                                        <X
                                            className="w-3 h-3 cursor-pointer hover:text-red-500"
                                            onClick={() => handleRemoveSkill(skill)}
                                        />
                                    </Badge>
                                ))}
                            </div>
                        </div>

                        {/* Description */}
                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <Label htmlFor="edit-description" className="text-xs font-semibold">Job Description *</Label>
                                <span className={`text-xs ${editFormData.description.length < 50 ? 'text-amber-600 font-medium' : 'text-gray-400'}`}>
                                    {editFormData.description.length} / 50 min characters
                                </span>
                            </div>
                            <Textarea
                                id="edit-description"
                                required
                                rows={6}
                                value={editFormData.description}
                                onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                                placeholder="Provide the detailed job requirements, roles, responsibilities, and qualifications..."
                                className="font-mono text-xs"
                            />
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditOpen(false)}
                                disabled={editSaving}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={editSaving}
                                className="bg-[#124A59] hover:bg-[#0e3b47] text-white"
                            >
                                {editSaving ? 'Saving Changes...' : 'Save Changes'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    )
}
