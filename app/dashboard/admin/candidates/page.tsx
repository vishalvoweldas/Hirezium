'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Download, Search, X, MapPin, Briefcase, GraduationCap, Eye, ArrowLeft, Loader2, FileSpreadsheet, Users } from 'lucide-react'
import ResumePreviewModal from '@/components/ResumePreviewModal'

export default function ManageCandidatesPage() {
    const [candidates, setCandidates] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [location, setLocation] = useState('')
    const [minExp, setMinExp] = useState('')
    const [maxExp, setMaxExp] = useState('')
    const [exporting, setExporting] = useState(false)
    const [previewData, setPreviewData] = useState<{ url: string | null; publicId?: string | null }>({
        url: null,
        publicId: null,
    })

    useEffect(() => {
        fetchCandidates()
    }, [])

    const fetchCandidates = async () => {
        const token = localStorage.getItem('token')
        try {
            const res = await fetch('/api/admin/candidates', {
                headers: { Authorization: `Bearer ${token}` },
            })
            const data = await res.json()
            setCandidates(data.candidates || [])
        } catch (error) {
            console.error('Failed to fetch candidates:', error)
        } finally {
            setLoading(false)
        }
    }

    const filteredCandidates = candidates.filter(candidate => {
        const profile = candidate.candidateProfile
        const matchesSearch = !search ||
            candidate.email.toLowerCase().includes(search.toLowerCase()) ||
            `${profile?.firstName} ${profile?.lastName}`.toLowerCase().includes(search.toLowerCase())

        const matchesLocation = !location ||
            profile?.location?.toLowerCase().includes(location.toLowerCase())

        const matchesExp = (!minExp || (profile?.experience || 0) >= parseFloat(minExp)) &&
            (!maxExp || (profile?.experience || 0) <= parseFloat(maxExp))

        return matchesSearch && matchesLocation && matchesExp
    })

    const handleExport = async (format: string) => {
        if (filteredCandidates.length === 0) {
            alert('No candidates match the current filters to export.')
            return
        }

        setExporting(true)
        const token = localStorage.getItem('token')
        const candidateIds = filteredCandidates.map(c => c.id)

        try {
            const res = await fetch('/api/admin/export/candidates', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    candidateIds,
                    format,
                    search: search.trim() || undefined,
                    location: location.trim() || undefined,
                    minExperience: minExp || undefined,
                    maxExperience: maxExp || undefined,
                }),
            })

            if (!res.ok) {
                const err = await res.json().catch(() => ({}))
                throw new Error(err.error || 'Failed to export candidate data')
            }

            const blob = await res.blob()
            const blobUrl = window.URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = blobUrl
            a.download = `candidates-filtered_${new Date().toISOString().split('T')[0]}.${format === 'pdf' ? 'pdf' : 'xlsx'}`
            document.body.appendChild(a)
            a.click()
            a.remove()
            window.URL.revokeObjectURL(blobUrl)
        } catch (error: any) {
            alert(error.message || 'Failed to export data')
        } finally {
            setExporting(false)
        }
    }

    const clearFilters = () => {
        setSearch('')
        setLocation('')
        setMinExp('')
        setMaxExp('')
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
                            <Users className="w-4 h-4 text-[#B9F12F]" />
                            Candidate Directory
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button
                            size="sm"
                            onClick={() => handleExport('excel')}
                            disabled={exporting || loading || filteredCandidates.length === 0}
                            className="bg-[#B9F12F] hover:bg-[#CCFF33] text-[#0B3048] font-bold text-xs shadow-xs"
                        >
                            <Download className="w-3.5 h-3.5 mr-1.5 text-[#0B3048]" />
                            {exporting ? 'Exporting...' : `Export (${filteredCandidates.length})`}
                        </Button>
                    </div>
                </div>
            </nav>

            <div className="container mx-auto px-4 py-8 max-w-6xl animate-fade-up">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B3048]">
                            Manage Candidates
                        </h1>
                        <p className="text-xs sm:text-sm text-[#4A463B] mt-1">
                            Showing <strong>{filteredCandidates.length}</strong> of {candidates.length} registered candidate profiles
                        </p>
                    </div>
                </div>

                {/* Filters */}
                <Card className="mb-6 bg-white border-[#E6E2D6] shadow-xs p-4 rounded-xl">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                        <div className="md:col-span-4 space-y-1.5">
                            <Label className="text-xs font-semibold text-[#0B3048]">Search by Name or Email</Label>
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8C877A]" />
                                <Input
                                    placeholder="Search candidate name or email..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="pl-8 h-9 text-xs border-[#E6E2D6] text-[#0B3048] focus:ring-[#0B3048]"
                                />
                            </div>
                        </div>

                        <div className="md:col-span-3 space-y-1.5">
                            <Label className="text-xs font-semibold text-[#0B3048]">Location</Label>
                            <Input
                                placeholder="City or region..."
                                value={location}
                                onChange={(e) => setLocation(e.target.value)}
                                className="h-9 text-xs border-[#E6E2D6] text-[#0B3048] focus:ring-[#0B3048]"
                            />
                        </div>

                        <div className="md:col-span-3 space-y-1.5">
                            <Label className="text-xs font-semibold text-[#0B3048]">Experience (Years)</Label>
                            <div className="flex items-center gap-2">
                                <Input
                                    type="number"
                                    placeholder="Min"
                                    value={minExp}
                                    onChange={(e) => setMinExp(e.target.value)}
                                    className="h-9 text-xs border-[#E6E2D6] text-[#0B3048]"
                                />
                                <span className="text-[#8C877A] text-xs">to</span>
                                <Input
                                    type="number"
                                    placeholder="Max"
                                    value={maxExp}
                                    onChange={(e) => setMaxExp(e.target.value)}
                                    className="h-9 text-xs border-[#E6E2D6] text-[#0B3048]"
                                />
                            </div>
                        </div>

                        <div className="md:col-span-2 flex items-center gap-2">
                            {(search || location || minExp || maxExp) ? (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={clearFilters}
                                    className="w-full h-9 text-xs border-[#E6E2D6] text-[#0B3048] hover:bg-[#F2F0E9]"
                                >
                                    <X className="w-3.5 h-3.5 mr-1" />
                                    Clear
                                </Button>
                            ) : null}
                        </div>
                    </div>
                </Card>

                {loading ? (
                    <div className="text-center py-20 text-[#8C877A]">
                        <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#0B3048] mb-2" />
                        <p className="text-xs">Loading candidates directory...</p>
                    </div>
                ) : filteredCandidates.length === 0 ? (
                    <Card className="bg-white border-[#E6E2D6] p-12 text-center">
                        <Users className="w-12 h-12 mx-auto text-[#8C877A] mb-3 opacity-40" />
                        <h3 className="text-base font-bold text-[#0B3048]">No candidates match your filters</h3>
                        <p className="text-xs text-[#8C877A] mt-1 max-w-sm mx-auto">
                            Try adjusting your search query, location, or experience criteria.
                        </p>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={clearFilters}
                            className="mt-4 text-xs border-[#E6E2D6] text-[#0B3048]"
                        >
                            Reset All Filters
                        </Button>
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {filteredCandidates.map((candidate) => {
                            const profile = candidate.candidateProfile
                            const candidateName = profile
                                ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || 'Candidate'
                                : candidate.email.split('@')[0]
                            const resumeUrl = profile?.resumeUrl

                            return (
                                <Card key={candidate.id} className="bg-white border-[#E6E2D6] shadow-xs rounded-xl card-hover flex flex-col justify-between overflow-hidden">
                                    <CardHeader className="p-5 pb-3 bg-[#FAF9F6] border-b border-[#E6E2D6]">
                                        <div className="flex justify-between items-start gap-2">
                                            <div>
                                                <CardTitle className="text-base font-bold text-[#0B3048]">
                                                    {candidateName}
                                                </CardTitle>
                                                <p className="text-xs text-[#4A463B] mt-0.5 break-all">{candidate.email}</p>
                                            </div>
                                            <Badge variant="outline" className="bg-[#B9F12F]/20 text-[#0B3048] border-[#B9F12F]/40 text-[10px] font-semibold shrink-0">
                                                {profile?.profileCompletion || 0}%
                                            </Badge>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="p-5 space-y-3.5 flex-1 flex flex-col justify-between">
                                        <div className="space-y-3">
                                            <div className="grid grid-cols-2 gap-2 text-xs text-[#4A463B]">
                                                <div className="flex items-center gap-1.5 truncate">
                                                    <MapPin className="w-3.5 h-3.5 text-[#8C877A] shrink-0" />
                                                    <span className="truncate">{profile?.location || 'Location unset'}</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 truncate">
                                                    <Briefcase className="w-3.5 h-3.5 text-[#8C877A] shrink-0" />
                                                    <span>{profile?.experience ? `${profile.experience} Yrs Exp` : 'Fresher'}</span>
                                                </div>
                                            </div>

                                            {profile?.currentRole && (
                                                <div className="text-xs text-[#4A463B]">
                                                    <span className="text-[#8C877A]">Role:</span> <strong className="text-[#0B3048]">{profile.currentRole}</strong>
                                                </div>
                                            )}

                                            {profile?.skills && profile.skills.length > 0 && (
                                                <div className="flex flex-wrap gap-1 pt-1">
                                                    {profile.skills.slice(0, 4).map((skill: string, i: number) => (
                                                        <Badge key={i} variant="secondary" className="text-[10px] px-2 py-0 bg-[#F2F0E9] text-[#0B3048] border-[#E6E2D6]">
                                                            {skill}
                                                        </Badge>
                                                    ))}
                                                    {profile.skills.length > 4 && (
                                                        <span className="text-[10px] text-[#8C877A] self-center">
                                                            +{profile.skills.length - 4}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        <div className="pt-3 border-t border-[#E6E2D6] flex items-center justify-between text-xs">
                                            <span className="text-[10px] text-[#8C877A]">
                                                Joined {new Date(candidate.createdAt).toLocaleDateString()}
                                            </span>
                                            {resumeUrl && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => setPreviewData({
                                                        url: resumeUrl,
                                                        publicId: profile?.resumePublicId
                                                    })}
                                                    className="h-7 text-xs gap-1 border-[#E6E2D6] text-[#0B3048] hover:bg-[#F2F0E9] font-medium"
                                                >
                                                    <Eye className="w-3.5 h-3.5" />
                                                    Resume
                                                </Button>
                                            )}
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
                open={!!previewData.url}
                url={previewData.url}
                publicId={previewData.publicId}
                onClose={() => setPreviewData({ url: null, publicId: null })}
            />
        </div>
    )
}
