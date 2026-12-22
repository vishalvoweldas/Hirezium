'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Edit, Trash2, Eye, XCircle, Archive, RotateCcw, Search } from 'lucide-react'

export default function ManageJobsPage() {
    const router = useRouter()
    const [jobs, setJobs] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')
    const [selectedJobId, setSelectedJobId] = useState('ALL')
    const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'CLOSED' | 'CLOSED_DEADLINE' | 'ARCHIVED'>('ALL')

    useEffect(() => {
        fetchJobs()
    }, [])

    const fetchJobs = async () => {
        try {
            const res = await fetch('/api/jobs?mine=true', {

            })
            const data = await res.json()
            setJobs(data.jobs || [])
        } catch (error) {
            console.error('Failed to fetch jobs:', error)
        } finally {
            setLoading(false)
        }
    }

    const handleDelete = async (jobId: string) => {
        if (!confirm('Are you sure you want to delete this job?')) return

        try {
            await fetch(`/api/jobs/${jobId}`, {
                method: 'DELETE',

            })
            setJobs(jobs.filter(j => j.id !== jobId))
        } catch (error) {
            alert('Failed to delete job')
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

    const filteredJobs = useMemo(() => {
        const q = searchQuery.trim().toLowerCase()
        return jobs.filter((job) => {
            if (selectedJobId !== 'ALL' && job.id !== selectedJobId) return false
            const eff = job.effectiveStatus || (job.archivedAt ? 'ARCHIVED' : !job.isActive ? 'CLOSED' : 'ACTIVE')
            if (statusFilter === 'ACTIVE' && eff !== 'ACTIVE') return false
            if (statusFilter === 'CLOSED' && eff !== 'CLOSED' && eff !== 'CLOSED_DEADLINE') return false
            if (statusFilter === 'CLOSED_DEADLINE' && eff !== 'CLOSED_DEADLINE') return false
            if (statusFilter === 'ARCHIVED' && eff !== 'ARCHIVED') return false
            if (q && !`${job.title || ''} ${job.location || ''}`.toLowerCase().includes(q)) return false
            return true
        })
    }, [jobs, selectedJobId, statusFilter, searchQuery])

    return (
        <div className="min-h-screen bg-gray-50">
            <nav className="gradient-primary text-white">
                <div className="container mx-auto px-4 py-4">
                    <div className="flex items-center justify-between">
                        <Link href="/dashboard/recruiter" className="flex items-center gap-0 text-lg md:text-2xl font-heading font-bold">
                            <img src="/icon-transparent.png" alt="Hirezium Logo" className="w-12 h-12 md:w-16 md:h-16 object-contain" />
                            <span>Hirezium</span>
                        </Link>
                        <div className="flex gap-3">
                            <Link href="/dashboard/recruiter">
                                <Button variant="secondary">Dashboard</Button>
                            </Link>
                            <Link href="/dashboard/recruiter/jobs/new">
                                <Button variant="secondary">Post New Job</Button>
                            </Link>
                        </div>
                    </div>
                </div>
            </nav>

            <div className="container mx-auto px-4 py-8">
                <h1 className="text-3xl font-heading font-bold mb-6">Manage Jobs</h1>

                {/* Filters */}
                {!loading && jobs.length > 0 && (
                    <Card className="mb-6">
                        <CardContent className="p-4">
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                                <div className="relative md:col-span-2">
                                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <Input
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Search job title or location..."
                                        className="pl-9 h-10"
                                    />
                                </div>
                                <select
                                    value={selectedJobId}
                                    onChange={(e) => setSelectedJobId(e.target.value)}
                                    aria-label="Filter by job"
                                    className="h-10 px-3 rounded-md border border-gray-300 bg-white text-sm"
                                >
                                    <option value="ALL">All Jobs ({jobs.length})</option>
                                    {jobs.map((j) => (
                                        <option key={j.id} value={j.id}>{j.title}</option>
                                    ))}
                                </select>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value as any)}
                                    aria-label="Filter by job status"
                                    className="h-10 px-3 rounded-md border border-gray-300 bg-white text-sm"
                                >
                                    <option value="ALL">All Statuses</option>
                                    <option value="ACTIVE">Active Only</option>
                                    <option value="CLOSED">Closed Only</option>
                                    <option value="CLOSED_DEADLINE">Deadline Expired</option>
                                    <option value="ARCHIVED">Archived Only</option>
                                </select>
                            </div>
                            <div className="mt-3 flex flex-wrap items-center justify-between text-xs text-gray-600 gap-2">
                                <span>Showing <strong>{filteredJobs.length}</strong> of {jobs.length} job(s)</span>
                                {(selectedJobId !== 'ALL' || searchQuery || statusFilter !== 'ALL') && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSelectedJobId('ALL')
                                            setSearchQuery('')
                                            setStatusFilter('ALL')
                                        }}
                                        className="text-blue-700 hover:underline font-medium"
                                    >
                                        Clear Filters
                                    </button>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                )}

                {loading ? (
                    <p>Loading...</p>
                ) : jobs.length === 0 ? (
                    <Card>
                        <CardContent className="py-12 text-center">
                            <p className="text-gray-500 mb-4">You haven&apos;t posted any jobs yet</p>
                            <Link href="/dashboard/recruiter/jobs/new">
                                <Button>Post Your First Job</Button>
                            </Link>
                        </CardContent>
                    </Card>
                ) : filteredJobs.length === 0 ? (
                    <Card>
                        <CardContent className="py-12 text-center space-y-3">
                            <p className="text-gray-500">No jobs match your selected filters.</p>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setSelectedJobId('ALL')
                                    setSearchQuery('')
                                    setStatusFilter('ALL')
                                }}
                            >
                                Clear Filters
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-4">
                        {filteredJobs.map((job) => (
                            <Card key={job.id}>
                                <CardHeader>
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <CardTitle className="text-xl">{job.title}</CardTitle>
                                            <p className="text-gray-600">{job.location}</p>
                                            <p className="text-xs text-gray-500 mt-1">
                                                Posted: {new Date(job.createdAt).toLocaleDateString()}
                                                {job.deadline ? ` • Deadline: ${new Date(job.deadline).toLocaleDateString()}` : ''}
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {job.effectiveStatus === 'ARCHIVED' ? (
                                                <Badge className="bg-slate-200 text-slate-800 border-none">Archived</Badge>
                                            ) : job.effectiveStatus === 'CLOSED_DEADLINE' ? (
                                                <Badge className="bg-amber-100 text-amber-900 border-none">Closed (Deadline Passed)</Badge>
                                            ) : job.isActive ? (
                                                <Badge variant="default">Active</Badge>
                                            ) : (
                                                <Badge variant="secondary">Closed</Badge>
                                            )}
                                            <Badge variant="outline">{job.applicantCount || 0} Applicants</Badge>
                                            {job.workMode === 'REMOTE' && (
                                                <Badge className="bg-green-100 text-green-800 border-none">Remote</Badge>
                                            )}
                                            {job.workMode === 'ON_SITE' && (
                                                <Badge variant="outline" className="text-blue-700 border-blue-200">On-site</Badge>
                                            )}
                                            {job.workMode === 'HYBRID' && (
                                                <Badge className="bg-purple-100 text-purple-800 border-none">Hybrid</Badge>
                                            )}
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Link href={`/jobs/${job.id}`}>
                                            <Button variant="outline" size="sm">
                                                <Eye className="w-4 h-4 mr-2" />
                                                View
                                            </Button>
                                        </Link>
                                        <Link href={`/dashboard/recruiter/jobs/edit/${job.id}`}>
                                            <Button variant="outline" size="sm">
                                                <Edit className="w-4 h-4 mr-2" />
                                                Edit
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
                                            >
                                                {job.isActive ? <XCircle className="w-4 h-4 mr-2" /> : <RotateCcw className="w-4 h-4 mr-2" />}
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
                                        >
                                            <Archive className="w-4 h-4 mr-2" />
                                            {job.archivedAt ? 'Unarchive' : 'Archive'}
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleDelete(job.id)}
                                        >
                                            <Trash2 className="w-4 h-4 mr-2" />
                                            Delete
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}
