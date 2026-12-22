'use client'

import { useState, useEffect, useRef, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
    ArrowLeft,
    Database,
    Upload,
    Sparkles,
    Search,
    CheckCircle2,
    AlertCircle,
    ShieldCheck,
    Ban,
    Loader2,
} from 'lucide-react'
import { parseWorkbookSheet, applyColumnMapping } from '@/lib/excel-parser'
import { useToast } from '@/components/shared/ToastProvider'
import ResumePreviewModal from '@/components/ResumePreviewModal'

function AdminExternalCandidatesContent() {
    const searchParams = useSearchParams()
    const { showToast } = useToast()
    const fileInputRef = useRef<HTMLInputElement>(null)

    const initialTabParam = searchParams.get('tab')
    const validTabs = ['database', 'import', 'matching', 'audit'] as const
    const initialTab = validTabs.includes(initialTabParam as any)
        ? (initialTabParam as (typeof validTabs)[number])
        : 'database'

    const [activeTab, setActiveTab] = useState<'database' | 'import' | 'matching' | 'audit'>(initialTab)

    useEffect(() => {
        const tab = searchParams.get('tab')
        if (tab && validTabs.includes(tab as any)) {
            setActiveTab(tab as (typeof validTabs)[number])
        }
    }, [searchParams])
    const [loading, setLoading] = useState(true)
    const [records, setRecords] = useState<any[]>([])
    const [countsByStatus, setCountsByStatus] = useState<Record<string, number>>({})
    const [batches, setBatches] = useState<any[]>([])
    const [recentLogs, setRecentLogs] = useState<any[]>([])
    const [total, setTotal] = useState(0)
    const [recordsPage, setRecordsPage] = useState(1)
    const [recordsLimit, setRecordsLimit] = useState(25)
    const [recordsPagination, setRecordsPagination] = useState<{
        page: number
        limit: number
        totalRecords: number
        totalPages: number
        hasNextPage: boolean
        hasPreviousPage: boolean
    }>({ page: 1, limit: 25, totalRecords: 0, totalPages: 1, hasNextPage: false, hasPreviousPage: false })

    const [search, setSearch] = useState('')
    const [statusFilter, setStatusFilter] = useState('ALL')
    const [permissionFilter, setPermissionFilter] = useState('ALL')

    // Import state
    const [importFile, setImportFile] = useState<File | null>(null)
    const [parsedRows, setParsedRows] = useState<any[]>([])
    const [contactPermission, setContactPermission] = useState(false)
    const [permissionBasis, setPermissionBasis] = useState('')
    const [importing, setImporting] = useState(false)
    const [importResult, setImportResult] = useState<any>(null)

    // Matching state
    const [jobs, setJobs] = useState<any[]>([])
    const [selectedJobId, setSelectedJobId] = useState('')
    const [matchSource, setMatchSource] = useState('ALL')
    const [matchMinScore, setMatchMinScore] = useState(0)
    const [matchCandidateType, setMatchCandidateType] = useState('ALL')
    const [matchExpFilter, setMatchExpFilter] = useState('ALL')
    const [matchSortBy, setMatchSortBy] = useState('score_desc')
    const [matchLocation, setMatchLocation] = useState('')
    const [matchEligibility, setMatchEligibility] = useState('ALL')
    const [matchQuery, setMatchQuery] = useState('')
    const [parsedJD, setParsedJD] = useState<any | null>(null)
    const [matchPage, setMatchPage] = useState(1)
    const [matchPagination, setMatchPagination] = useState<any>(null)
    const [matching, setMatching] = useState(false)
    const [matchResults, setMatchResults] = useState<any[]>([])
    const [matchSummary, setMatchSummary] = useState<any>(null)
    const [selectedMatchKeys, setSelectedMatchKeys] = useState<Set<string>>(new Set())
    const [creatingDraft, setCreatingDraft] = useState(false)
    const [previewCandidate, setPreviewCandidate] = useState<any | null>(null)
    const [resumePreviewTarget, setResumePreviewTarget] = useState<{ url?: string | null; publicId?: string | null } | null>(null)
    const [feedbackVerdict, setFeedbackVerdict] = useState('RELEVANT')
    const [savingFeedback, setSavingFeedback] = useState(false)

    const handleSaveFeedback = async () => {
        if (!previewCandidate || !selectedJobId) return
        setSavingFeedback(true)
        try {
            const res = await fetch('/api/admin/matching/feedback', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    jobId: selectedJobId,
                    candidateSource: previewCandidate.source,
                    candidateId: previewCandidate.id,
                    verdict: feedbackVerdict,
                    matchScore: previewCandidate.score,
                    eligibility: previewCandidate.eligibilityStatus,
                }),
            })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error || 'Failed to save feedback')
            showToast('Recruiter feedback saved', 'success')
        } catch (err: any) {
            showToast(err?.message || 'Failed to save feedback', 'error')
        } finally {
            setSavingFeedback(false)
        }
    }

    useEffect(() => {
        fetchRecords(1, recordsLimit)
        fetchJobs()
    }, [statusFilter, permissionFilter, recordsLimit])

    const fetchRecords = async (targetPage = recordsPage, targetLimit = recordsLimit) => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            params.set('page', String(targetPage))
            params.set('limit', String(targetLimit))
            if (search.trim()) params.set('search', search.trim())
            if (statusFilter !== 'ALL') params.set('status', statusFilter)
            if (permissionFilter !== 'ALL') params.set('permission', permissionFilter)

            const res = await fetch(`/api/admin/external-candidates?${params.toString()}`, {

            })
            if (res.ok) {
                const data = await res.json()
                setRecords(data.data || data.records || [])
                setCountsByStatus(data.countsByStatus || {})
                setBatches(data.batches || [])
                setRecentLogs(data.recentLogs || [])
                const pg = data.pagination || {}
                const totalRecords = pg.totalRecords ?? pg.total ?? 0
                const totalPages = pg.totalPages ?? Math.max(1, Math.ceil(totalRecords / targetLimit))
                setTotal(totalRecords)
                setRecordsPage(pg.page ?? targetPage)
                setRecordsPagination({
                    page: pg.page ?? targetPage,
                    limit: pg.limit ?? targetLimit,
                    totalRecords,
                    totalPages,
                    hasNextPage: pg.hasNextPage ?? targetPage < totalPages,
                    hasPreviousPage: pg.hasPreviousPage ?? targetPage > 1,
                })
            }
        } catch (err) {
            console.error('Failed to load external candidates:', err)
        } finally {
            setLoading(false)
        }
    }

    const fetchJobs = async () => {
        try {
            const res = await fetch('/api/jobs?limit=200', {

            })
            if (res.ok) {
                const data = await res.json()
                setJobs(data.jobs || [])
            }
        } catch (err) {
            console.error('Failed to fetch jobs:', err)
        }
    }

    const normalizeHeaderKey = (k: string) =>
        k.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

    const pickExtraValue = (extra: Record<string, any> | undefined | null, patterns: RegExp[]): string => {
        if (!extra || typeof extra !== 'object') return ''
        const entries = Object.entries(extra)
        for (const pattern of patterns) {
            for (const [key, val] of entries) {
                if (pattern.test(normalizeHeaderKey(key)) && val !== null && val !== undefined && String(val).trim() !== '') {
                    return String(val).trim()
                }
            }
        }
        return ''
    }

    const formatExternalExp = (rec: any): string => {
        if (rec.experience !== null && rec.experience !== undefined) {
            return rec.experience === 0 ? 'Fresher (0 yrs)' : `${rec.experience} yrs`
        }
        const metaExp = pickExtraValue(rec.rawMetadata, [
            /\byears?\s+of\s+exp/i,
            /\btotal\s+exp/i,
            /\bexperience\b/i,
            /\bexp\b/i,
            /\byoe\b/i,
        ])
        if (metaExp) return metaExp
        return 'N/A'
    }

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        setImportFile(file)
        setImportResult(null)
        try {
            const buf = await file.arrayBuffer()
            const sheet = parseWorkbookSheet(buf)
            const mapped = applyColumnMapping(sheet.rawRows, sheet.detectedMapping)
            setParsedRows(
                mapped.rows.map((r) => ({
                    fullName: r.name,
                    firstName: r.firstName,
                    middleName: r.middleName,
                    lastName: r.lastName,
                    email: r.email,
                    phone: pickExtraValue(r.extra, [/\bphone\b/, /\bmobile\b/, /\bcontact\b/, /\bwhatsapp\b/]),
                    city: pickExtraValue(r.extra, [/\bcity\b/, /\blocation\b/, /\bplace\b/, /\baddress\b/]),
                    experience: pickExtraValue(r.extra, [/\byears?\s+of\s+exp/, /\btotal\s+exp/, /\bexperience\b/, /\bexp\b/, /\byoe\b/]) || null,
                    skills: pickExtraValue(r.extra, [/\bskills?\b/, /\bexpertise\b/, /\bcompetenc/]),
                    qualification: pickExtraValue(r.extra, [/\bhighest\s+qual/, /\bqualification\b/, /\beducation\b/, /\bdegree\b/]),
                    currentCompany: pickExtraValue(r.extra, [/\blast\s+org/, /\bcurrent\s+org/, /\bcurrent\s+company\b/, /\borganization\b/, /\bcompany\b/, /\bemployer\b/]),
                    currentRole: pickExtraValue(r.extra, [/\bcurrent\s+role\b/, /\bdesignation\b/, /\bjob\s+title\b/, /\brole\b/]),
                    extra: r.extra,
                }))
            )
        } catch (err: any) {
            showToast(err?.message || 'Failed to parse file', 'error')
            setParsedRows([])
        }
    }

    const handleRunImport = async () => {
        if (!importFile || parsedRows.length === 0) return
        setImporting(true)
        try {
            const res = await fetch('/api/admin/external-candidates/import', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    fileName: importFile.name,
                    source: 'EXCEL_IMPORT',
                    contactPermission,
                    permissionBasis: permissionBasis.trim() || null,
                    candidates: parsedRows,
                }),
            })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error || 'Import failed')
            setImportResult(data)
            showToast(`Imported ${data.insertedCount} external candidate(s)`, 'success')
            fetchRecords()
        } catch (err: any) {
            showToast(err.message || 'Import failed', 'error')
        } finally {
            setImporting(false)
        }
    }

    const handleToggleSuppression = async (rec: any) => {
        try {
            const res = await fetch('/api/admin/external-candidates', {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    id: rec.id,
                    unsubscribed: !rec.unsubscribed,
                    suppressedReason: !rec.unsubscribed ? 'Admin manual suppression' : null,
                }),
            })
            if (res.ok) {
                showToast(rec.unsubscribed ? 'Record unsuppressed' : 'Record suppressed', 'success')
                fetchRecords()
            }
        } catch {
            showToast('Failed to update suppression', 'error')
        }
    }

    const handleTogglePermission = async (rec: any) => {
        try {
            const res = await fetch('/api/admin/external-candidates', {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    id: rec.id,
                    contactPermission: !rec.contactPermission,
                }),
            })
            if (res.ok) {
                showToast('Contact permission updated', 'success')
                fetchRecords()
            }
        } catch {
            showToast('Failed to update permission', 'error')
        }
    }

    const handleRunMatching = async (targetPage = 1) => {
        if (!selectedJobId) return
        setMatching(true)
        try {
            const params = new URLSearchParams({
                jobId: selectedJobId,
                source: matchSource,
                eligibility: matchEligibility,
                expFilter: matchExpFilter,
                sortBy: matchSortBy,
                minScore: String(matchMinScore),
                candidateType: matchCandidateType,
                page: String(targetPage),
                limit: '25',
            })
            if (matchLocation.trim()) params.set('location', matchLocation.trim())
            if (matchQuery.trim()) params.set('q', matchQuery.trim())
            const res = await fetch(`/api/admin/matching?${params.toString()}`, {

            })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error || 'Matching failed')
            setMatchResults(data.data || data.results || [])
            setMatchSummary(data.summary || null)
            const pg = data.pagination || {}
            const totalRecords = pg.totalRecords ?? pg.total ?? 0
            const totalPages = pg.totalPages ?? Math.max(1, Math.ceil(totalRecords / 25))
            const resolvedPage = pg.page ?? targetPage
            setMatchPagination({
                ...pg,
                page: resolvedPage,
                pageSize: pg.pageSize ?? pg.limit ?? 25,
                total: totalRecords,
                totalRecords,
                totalPages,
                hasNextPage: pg.hasNextPage ?? resolvedPage < totalPages,
                hasPreviousPage: pg.hasPreviousPage ?? resolvedPage > 1,
            })
            setParsedJD(data.parsedJD || null)
            setMatchPage(resolvedPage)
        } catch (err: any) {
            showToast(err.message || 'Failed to run matching', 'error')
        } finally {
            setMatching(false)
        }
    }

    const toggleSelectCandidate = (r: any) => {
        if (!r.eligibleForCampaign) return
        const key = `${r.source}:${r.id}`
        const next = new Set(selectedMatchKeys)
        if (next.has(key)) next.delete(key)
        else next.add(key)
        setSelectedMatchKeys(next)
    }

    const selectAllEligibleOnPage = () => {
        const next = new Set(selectedMatchKeys)
        for (const r of matchResults) {
            if (r.eligibleForCampaign) next.add(`${r.source}:${r.id}`)
        }
        setSelectedMatchKeys(next)
    }

    const handleCreateJobCampaign = async () => {
        if (selectedMatchKeys.size === 0 || !selectedJobId) return
        setCreatingDraft(true)
        try {
            const recipients = Array.from(selectedMatchKeys).map((k) => {
                const [source, id] = k.split(':')
                return { source, id }
            })
            const res = await fetch('/api/admin/campaigns/draft', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ jobId: selectedJobId, recipients }),
            })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error || 'Failed to create campaign draft')
            window.location.href = data.redirectUrl
        } catch (err: any) {
            showToast(err.message || 'Failed to create campaign draft', 'error')
        } finally {
            setCreatingDraft(false)
        }
    }

    return (
        <div className="min-h-screen bg-[#FAF9F6] pb-16">
            <nav className="bg-[#061D29] text-white border-b border-white/10 sticky top-0 z-30">
                <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                        <Link href="/dashboard/admin" className="flex items-center gap-1.5 text-xs sm:text-sm text-[#FAF9F6] hover:text-[#B9F12F]">
                            <ArrowLeft className="w-4 h-4" />
                            <span>Dashboard</span>
                        </Link>
                        <span className="text-white/30">|</span>
                        <span className="font-heading font-bold text-sm sm:text-lg flex items-center gap-2 truncate">
                            <Database className="w-4 h-4 text-[#B9F12F] shrink-0" />
                            External Candidate Database
                        </span>
                    </div>
                </div>
            </nav>

            <div className="container mx-auto px-4 py-6 max-w-7xl space-y-6">
                {/* Lifecycle KPI Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <Card className="border-slate-200"><CardContent className="p-4"><p className="text-xs text-slate-500">Total External</p><p className="text-2xl font-bold text-[#061D29]">{total}</p></CardContent></Card>
                    <Card className="border-slate-200"><CardContent className="p-4"><p className="text-xs text-slate-500">UNREGISTERED</p><p className="text-2xl font-bold text-[#0B3048]">{countsByStatus.UNREGISTERED || 0}</p></CardContent></Card>
                    <Card className="border-amber-200"><CardContent className="p-4"><p className="text-xs text-amber-700">LINK_PENDING</p><p className="text-2xl font-bold text-amber-800">{countsByStatus.LINK_PENDING || 0}</p></CardContent></Card>
                    <Card className="border-emerald-200"><CardContent className="p-4"><p className="text-xs text-emerald-700">REGISTERED (Linked)</p><p className="text-2xl font-bold text-emerald-800">{countsByStatus.REGISTERED || 0}</p></CardContent></Card>
                </div>

                {/* Tab Pills */}
                <div className="flex flex-wrap gap-2">
                    {[
                        { id: 'database', label: 'External Records', icon: Database },
                        { id: 'import', label: 'Import Excel/CSV', icon: Upload },
                        { id: 'matching', label: 'Unified Job Matching', icon: Sparkles },
                        { id: 'audit', label: 'Batches & Audit Logs', icon: ShieldCheck },
                    ].map((t) => {
                        const Icon = t.icon
                        return (
                            <Button
                                key={t.id}
                                type="button"
                                variant={activeTab === t.id ? 'default' : 'outline'}
                                onClick={() => setActiveTab(t.id as any)}
                                className={activeTab === t.id ? 'bg-[#0B3048] text-white' : ''}
                            >
                                <Icon className="w-4 h-4 mr-1.5" />
                                {t.label}
                            </Button>
                        )
                    })}
                </div>

                {/* Tab 1: Database */}
                {activeTab === 'database' && (
                    <Card className="border-slate-200 bg-white">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-lg text-[#061D29]">External Candidate Records (Isolated Storage)</CardTitle>
                            <CardDescription className="text-xs">
                                Stored strictly in ExternalCandidate. Never creates User accounts, CandidateProfile rows, or Job Applications.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                                <div className="sm:col-span-2 relative">
                                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <Input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && fetchRecords()} placeholder="Search name, email, city..." className="pl-9 h-10" />
                                </div>
                                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white">
                                    <option value="ALL">All Lifecycle States</option>
                                    <option value="UNREGISTERED">UNREGISTERED</option>
                                    <option value="LINK_PENDING">LINK_PENDING</option>
                                    <option value="REGISTERED">REGISTERED</option>
                                </select>
                                <select value={permissionFilter} onChange={(e) => setPermissionFilter(e.target.value)} className="h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white">
                                    <option value="ALL">All Permissions</option>
                                    <option value="PERMITTED">Contact Permitted</option>
                                    <option value="NO_PERMISSION">No Permission</option>
                                    <option value="UNSUBSCRIBED">Unsubscribed / Suppressed</option>
                                </select>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-xs sm:text-sm text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase">
                                            <th className="py-2.5 pr-3">Candidate</th>
                                            <th className="py-2.5 pr-3">Qualification / Org</th>
                                            <th className="py-2.5 pr-3">Location / Exp</th>
                                            <th className="py-2.5 pr-3">Lifecycle</th>
                                            <th className="py-2.5 pr-3">Contact Status</th>
                                            <th className="py-2.5 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {loading ? (
                                            <tr><td colSpan={6} className="py-8 text-center text-slate-500">Loading...</td></tr>
                                        ) : records.length === 0 ? (
                                            <tr><td colSpan={6} className="py-8 text-center text-slate-500">No external candidates found.</td></tr>
                                        ) : records.map((rec) => {
                                            const phone = rec.phone || pickExtraValue(rec.rawMetadata, [/\bphone\b/, /\bmobile\b/, /\bcontact\b/])
                                            const qual = rec.qualification || pickExtraValue(rec.rawMetadata, [/\bhighest\s+qual/, /\bqualification\b/, /\beducation\b/, /\bdegree\b/])
                                            const org = rec.currentCompany || pickExtraValue(rec.rawMetadata, [/\blast\s+org/, /\bcurrent\s+org/, /\borganization\b/, /\bcompany\b/])
                                            const notice = pickExtraValue(rec.rawMetadata, [/\bnotice\s*period\b/, /\bnotice\b/])
                                            return (
                                                <tr key={rec.id} className="border-b border-slate-100">
                                                    <td className="py-2.5 pr-3">
                                                        <div className="font-semibold text-[#061D29]">{rec.fullName || '—'}</div>
                                                        <div className="text-xs text-slate-500">{rec.email}</div>
                                                        {phone && <div className="text-[11px] text-slate-500">{phone}</div>}
                                                    </td>
                                                    <td className="py-2.5 pr-3 text-xs text-slate-600 max-w-[220px]">
                                                        <div className="truncate font-medium text-[#061D29]">{qual || '—'}</div>
                                                        {org && <div className="truncate text-[11px] text-slate-500">{org}</div>}
                                                        {notice && <div className="text-[11px] text-slate-500">Notice: {notice}</div>}
                                                    </td>
                                                    <td className="py-2.5 pr-3 text-xs text-slate-600">
                                                        {rec.city || rec.location || 'Unspecified'} • <strong>{formatExternalExp(rec)}</strong>
                                                    </td>
                                                    <td className="py-2.5 pr-3"><Badge variant="outline">{rec.status}</Badge></td>
                                                    <td className="py-2.5 pr-3">
                                                        {rec.unsubscribed ? (
                                                            <Badge className="bg-rose-100 text-rose-800 border-rose-200">Suppressed</Badge>
                                                        ) : rec.contactPermission ? (
                                                            <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">Permitted</Badge>
                                                        ) : (
                                                            <Badge variant="outline" className="text-slate-600">No Permission</Badge>
                                                        )}
                                                    </td>
                                                    <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                                                        <Button size="sm" variant="outline" onClick={() => handleTogglePermission(rec)} className="h-8 text-xs">
                                                            {rec.contactPermission ? 'Revoke Perm.' : 'Grant Perm.'}
                                                        </Button>
                                                        <Button size="sm" variant="outline" onClick={() => handleToggleSuppression(rec)} className="h-8 text-xs text-rose-700 border-rose-200">
                                                            <Ban className="w-3 h-3 mr-1" />
                                                            {rec.unsubscribed ? 'Unsuppress' : 'Suppress'}
                                                        </Button>
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Server-side Pagination Controls */}
                            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 text-xs text-slate-600">
                                <div className="flex flex-wrap items-center gap-3">
                                    <span>
                                        {recordsPagination.totalRecords === 0
                                            ? 'Showing 0 records'
                                            : `Showing ${(recordsPagination.page - 1) * recordsPagination.limit + 1}–${Math.min(
                                                  recordsPagination.page * recordsPagination.limit,
                                                  recordsPagination.totalRecords
                                              )} of ${recordsPagination.totalRecords}`}
                                    </span>
                                    <label className="inline-flex items-center gap-1.5">
                                        <span>Rows:</span>
                                        <select
                                            value={recordsLimit}
                                            onChange={(e) => {
                                                setRecordsLimit(Number(e.target.value))
                                                setRecordsPage(1)
                                            }}
                                            className="h-8 px-2 rounded border border-slate-200 bg-white text-xs"
                                        >
                                            <option value={25}>25</option>
                                            <option value={50}>50</option>
                                            <option value={100}>100</option>
                                        </select>
                                    </label>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={!recordsPagination.hasPreviousPage || loading}
                                        onClick={() => fetchRecords(recordsPagination.page - 1, recordsLimit)}
                                        className="h-8 text-xs"
                                    >
                                        Previous
                                    </Button>
                                    {Array.from({ length: Math.min(5, recordsPagination.totalPages) }, (_, i) => {
                                        const start = Math.max(
                                            1,
                                            Math.min(recordsPagination.page - 2, recordsPagination.totalPages - 4)
                                        )
                                        const pNum = start + i
                                        if (pNum > recordsPagination.totalPages) return null
                                        return (
                                            <Button
                                                key={pNum}
                                                size="sm"
                                                variant={pNum === recordsPagination.page ? 'default' : 'outline'}
                                                disabled={loading}
                                                onClick={() => fetchRecords(pNum, recordsLimit)}
                                                className={`h-8 w-8 p-0 text-xs ${pNum === recordsPagination.page ? 'bg-[#0B3048] text-white' : ''}`}
                                            >
                                                {pNum}
                                            </Button>
                                        )
                                    })}
                                    <span className="px-1.5 text-[11px] text-slate-500">
                                        Page {recordsPagination.page} of {recordsPagination.totalPages}
                                    </span>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={!recordsPagination.hasNextPage || loading}
                                        onClick={() => fetchRecords(recordsPagination.page + 1, recordsLimit)}
                                        className="h-8 text-xs"
                                    >
                                        Next
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Tab 2: Import */}
                {activeTab === 'import' && (
                    <Card className="border-slate-200 bg-white">
                        <CardHeader>
                            <CardTitle className="text-lg text-[#061D29]">Import External Candidates</CardTitle>
                            <CardDescription className="text-xs">
                                Bulk-inserts into ExternalCandidate with skipDuplicates in batches of 500. Always creates UNREGISTERED records.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleFileSelect} className="block text-sm" />
                            <div className="space-y-2">
                                <label className="flex items-center gap-2 text-sm text-[#061D29]">
                                    <input type="checkbox" checked={contactPermission} onChange={(e) => setContactPermission(e.target.checked)} className="w-4 h-4" />
                                    Confirm appropriate contact permission has been established for these candidates
                                </label>
                                {contactPermission && (
                                    <Input value={permissionBasis} onChange={(e) => setPermissionBasis(e.target.value)} placeholder="Permission basis (e.g. Opt-in form, Job fair consent)" className="max-w-md" />
                                )}
                            </div>
                            {parsedRows.length > 0 && (
                                <p className="text-sm text-slate-700">Ready to import <strong>{parsedRows.length}</strong> row(s) from <strong>{importFile?.name}</strong>.</p>
                            )}
                            <Button disabled={importing || parsedRows.length === 0} onClick={handleRunImport} className="bg-[#0B3048] text-white">
                                {importing ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Importing...</> : 'Import into ExternalCandidate'}
                            </Button>
                            {importResult && (
                                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-start gap-2">
                                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                                    <div>
                                        <p className="font-semibold">{importResult.message}</p>
                                        <p className="text-xs mt-1">Inserted: {importResult.insertedCount} • Duplicates skipped: {importResult.duplicateCount} • Invalid: {importResult.invalidCount}</p>
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}

                {/* Tab 3: Unified Job Matching */}
                {activeTab === 'matching' && (
                    <Card className="border-slate-200 bg-white">
                        <CardHeader>
                            <CardTitle className="text-lg text-[#061D29]">Unified Job Matching Intelligence</CardTitle>
                            <CardDescription className="text-xs">
                                Searches both ExternalCandidate and registered Hirezium CandidateProfile records. Source is clearly labeled on every match.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
                                <select value={selectedJobId} onChange={(e) => { setSelectedJobId(e.target.value); setSelectedMatchKeys(new Set()); setParsedJD(null) }} className="lg:col-span-2 h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white">
                                    <option value="">Select Job Opening...</option>
                                    {jobs.map((j) => (
                                        <option key={j.id} value={j.id}>{j.title} ({j.location})</option>
                                    ))}
                                </select>
                                <select value={matchSource} onChange={(e) => setMatchSource(e.target.value)} className="h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white">
                                    <option value="ALL">Both Sources</option>
                                    <option value="REGISTERED">Registered Only</option>
                                    <option value="EXTERNAL">External Only</option>
                                </select>
                                <select value={matchEligibility} onChange={(e) => setMatchEligibility(e.target.value)} className="h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white">
                                    <option value="ALL">All Eligibility</option>
                                    <option value="ELIGIBLE">Eligible</option>
                                    <option value="POTENTIALLY_ELIGIBLE">Potentially Eligible</option>
                                    <option value="NOT_ELIGIBLE">Not Eligible</option>
                                </select>
                                <select value={matchCandidateType} onChange={(e) => setMatchCandidateType(e.target.value)} className="h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white">
                                    <option value="ALL">All Types</option>
                                    <option value="FRESHER">Freshers</option>
                                    <option value="EXPERIENCED">Experienced</option>
                                </select>
                                <Input value={matchLocation} onChange={(e) => setMatchLocation(e.target.value)} placeholder="City..." className="h-10 text-sm" />
                                <Button disabled={!selectedJobId || matching} onClick={() => handleRunMatching(1)} className="bg-[#0B3048] text-white h-10">
                                    {matching ? 'Matching...' : 'Run Matching'}
                                </Button>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2">
                                <select
                                    value={matchExpFilter}
                                    onChange={(e) => setMatchExpFilter(e.target.value)}
                                    aria-label="Filter by normalized experience"
                                    className="h-9 px-3 rounded-lg border border-slate-200 text-xs bg-white"
                                >
                                    <option value="ALL">All Experience</option>
                                    <option value="FRESHER">Fresher (0 months)</option>
                                    <option value="0_6M">0–6 Months</option>
                                    <option value="6_12M">6–12 Months</option>
                                    <option value="1_2Y">1–2 Years (12–24m)</option>
                                    <option value="2_3Y">2–3 Years (24–36m)</option>
                                    <option value="3_5Y">3–5 Years (36–60m)</option>
                                    <option value="5Y_PLUS">5+ Years (60m+)</option>
                                </select>
                                <select
                                    value={matchSortBy}
                                    onChange={(e) => setMatchSortBy(e.target.value)}
                                    aria-label="Sort match results"
                                    className="h-9 px-3 rounded-lg border border-slate-200 text-xs bg-white"
                                >
                                    <option value="score_desc">Sort: Highest Match Score</option>
                                    <option value="exp_desc">Sort: Most Experience</option>
                                    <option value="score_asc">Sort: Lowest Match Score</option>
                                </select>
                                <Input
                                    value={matchQuery}
                                    onChange={(e) => setMatchQuery(e.target.value)}
                                    placeholder="Search across full profile, education, work history & resume text (e.g. B.Sc Nursing, SQL, KYC)..."
                                    className="h-9 text-xs flex-1"
                                />
                            </div>

                            {parsedJD && (
                                <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6E2D6] space-y-2 text-xs">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-bold text-[#061D29]">JD Intelligence Summary</span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {parsedJD.domain && <Badge variant="outline" className="text-[10px]">{parsedJD.domain}</Badge>}
                                            <Badge variant="outline" className="text-[10px]">{parsedJD.seniorityLevel}</Badge>
                                            <Badge className="bg-[#061D29] text-[#B9F12F] text-[10px]">Hybrid Explainable</Badge>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-slate-700">
                                        <div><strong>Mandatory Skills:</strong> {parsedJD.mandatorySkills?.map((s: any) => s.value).join(', ') || 'None specified'}</div>
                                        <div><strong>Preferred Skills:</strong> {parsedJD.preferredSkills?.map((s: any) => s.value).join(', ') || 'None specified'}</div>
                                        <div><strong>Required Education:</strong> {parsedJD.requiredEducation?.map((q: any) => q.value).join(', ') || 'Open / unspecified'}</div>
                                        <div><strong>Certifications/Licences:</strong> {parsedJD.mandatoryCertifications?.map((c: any) => c.value).join(', ') || 'None specified'}</div>
                                    </div>
                                    {parsedJD.conflicts?.length > 0 && (
                                        <div className="p-2 rounded bg-amber-50 border border-amber-200 text-amber-900">
                                            <strong>Review Conflicts:</strong> {parsedJD.conflicts.join(' • ')}
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2">
                                    <label className="text-slate-600">Min Score: <strong>{matchMinScore}%</strong></label>
                                    <input type="range" min={0} max={90} step={10} value={matchMinScore} onChange={(e) => setMatchMinScore(Number(e.target.value))} />
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <Button type="button" size="sm" variant="outline" onClick={selectAllEligibleOnPage} disabled={matchResults.length === 0}>
                                        Select Eligible on Page
                                    </Button>
                                    {selectedMatchKeys.size > 0 && (
                                        <>
                                            <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedMatchKeys(new Set())}>
                                                Clear ({selectedMatchKeys.size})
                                            </Button>
                                            <Button type="button" size="sm" disabled={creatingDraft} onClick={handleCreateJobCampaign} className="bg-[#B9F12F] hover:bg-[#CCFF33] text-[#061D29] font-bold">
                                                {creatingDraft ? 'Preparing...' : `Create Job Campaign (${selectedMatchKeys.size})`}
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>

                            {matchSummary && (
                                <div className="space-y-2">
                                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
                                        <div className="p-2.5 rounded-lg border bg-[#FAF9F6]">Evaluated: <strong>{matchSummary.totalEvaluated}</strong></div>
                                        <div className="p-2.5 rounded-lg border bg-emerald-50 border-emerald-200">Eligible: <strong>{matchSummary.eligibleCandidates ?? 0}</strong></div>
                                        <div className="p-2.5 rounded-lg border bg-amber-50 border-amber-200">Potentially Eligible: <strong>{matchSummary.potentiallyEligibleCandidates ?? 0}</strong></div>
                                        <div className="p-2.5 rounded-lg border bg-rose-50 border-rose-200">Not Eligible: <strong>{matchSummary.ineligibleCandidates ?? 0}</strong></div>
                                        <div className="p-2.5 rounded-lg border bg-[#0B3048]/5">Good/Exc (≥70%): <strong>{matchSummary.highMatch}</strong></div>
                                        <div className="p-2.5 rounded-lg border bg-blue-50 border-blue-200">Campaign Eligible: <strong>{matchSummary.campaignEligible ?? matchSummary.eligibleCount}</strong></div>
                                    </div>
                                    {typeof matchSummary.campaignExcludedCount === 'number' && matchSummary.campaignExcludedCount > 0 && (
                                        <p className="text-[11px] text-slate-600 bg-slate-50 px-3 py-1.5 rounded border border-slate-200">
                                            <strong>Filtered Results:</strong> {matchSummary.matchedCount} •{' '}
                                            <strong>Campaign Eligible:</strong> {matchSummary.campaignEligible ?? matchSummary.eligibleCount} •{' '}
                                            <strong>Excluded from Outreach:</strong> {matchSummary.campaignExcludedCount} (
                                            {Object.entries(matchSummary.campaignExclusionBreakdown || {})
                                                .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`)
                                                .join(', ')}
                                            )
                                        </p>
                                    )}
                                </div>
                            )}

                            <div className="overflow-x-auto">
                                <table className="w-full text-xs sm:text-sm text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase">
                                            <th className="py-2 pr-2 w-8"></th>
                                            <th className="py-2 pr-3">Score</th>
                                            <th className="py-2 pr-3">Source</th>
                                            <th className="py-2 pr-3">Candidate</th>
                                            <th className="py-2 pr-3">Eligibility</th>
                                            <th className="py-2 pr-3">Location / Exp</th>
                                            <th className="py-2 text-right">Preview</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {matchResults.map((r) => {
                                            const key = `${r.source}:${r.id}`
                                            const checked = selectedMatchKeys.has(key)
                                            return (
                                                <tr key={key} className="border-b border-slate-100">
                                                    <td className="py-2 pr-2">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            disabled={!r.eligibleForCampaign}
                                                            onChange={() => toggleSelectCandidate(r)}
                                                            aria-label={`Select ${r.email}`}
                                                            className="w-4 h-4"
                                                        />
                                                    </td>
                                                    <td className="py-2 pr-3">
                                                        <div className="font-bold text-[#0B3048]">{r.score}%</div>
                                                        <div className="text-[10px] text-slate-500">{r.matchCategory || ''}</div>
                                                    </td>
                                                    <td className="py-2 pr-3">
                                                        <Badge className={r.source === 'REGISTERED' ? 'bg-[#0B3048] text-white' : 'bg-[#B9F12F]/30 text-[#061D29] border border-[#B9F12F]'}>
                                                            {r.source}
                                                        </Badge>
                                                    </td>
                                                    <td className="py-2 pr-3">
                                                        <div className="font-semibold text-[#061D29]">{r.fullName || '—'}</div>
                                                        <div className="text-xs text-slate-500">{r.email}</div>
                                                    </td>
                                                    <td className="py-2 pr-3 space-y-1">
                                                        <div>
                                                            {r.eligibilityStatus === 'ELIGIBLE' ? (
                                                                <Badge className="bg-emerald-100 text-emerald-900 border-emerald-200 text-[10px]">ELIGIBLE</Badge>
                                                            ) : r.eligibilityStatus === 'POTENTIALLY_ELIGIBLE' ? (
                                                                <Badge className="bg-amber-100 text-amber-900 border-amber-200 text-[10px]">POTENTIALLY ELIGIBLE</Badge>
                                                            ) : (
                                                                <Badge className="bg-rose-100 text-rose-800 border-rose-200 text-[10px]">NOT ELIGIBLE</Badge>
                                                            )}
                                                        </div>
                                                        {!r.eligibleForCampaign && (
                                                            <div className="text-[10px] text-rose-700">Campaign: {r.eligibilityReason || 'Excluded'}</div>
                                                        )}
                                                    </td>
                                                    <td className="py-2 pr-3 text-xs text-slate-600">{r.city || r.location || 'Unspecified'} • {r.experienceLabel}</td>
                                                    <td className="py-2 text-right">
                                                        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setPreviewCandidate(r)}>
                                                            Preview
                                                        </Button>
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {matchPagination && (matchPagination.totalRecords ?? matchPagination.total ?? 0) > 0 && (
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 text-xs">
                                    <span className="text-slate-600">
                                        Showing {(matchPagination.page - 1) * (matchPagination.pageSize ?? 25) + 1}–{Math.min(
                                            matchPagination.page * (matchPagination.pageSize ?? 25),
                                            matchPagination.totalRecords ?? matchPagination.total
                                        )}{' '}
                                        of <strong>{matchPagination.totalRecords ?? matchPagination.total}</strong> filtered results • Page {matchPagination.page} of {matchPagination.totalPages}
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={!matchPagination.hasPreviousPage || matching}
                                            onClick={() => handleRunMatching(matchPagination.page - 1)}
                                        >
                                            Previous
                                        </Button>
                                        {Array.from({ length: Math.min(5, matchPagination.totalPages) }, (_, i) => {
                                            const start = Math.max(1, Math.min(matchPagination.page - 2, matchPagination.totalPages - 4))
                                            const pNum = start + i
                                            if (pNum > matchPagination.totalPages) return null
                                            return (
                                                <Button
                                                    key={pNum}
                                                    size="sm"
                                                    variant={pNum === matchPagination.page ? 'default' : 'outline'}
                                                    disabled={matching}
                                                    onClick={() => handleRunMatching(pNum)}
                                                    className={`h-8 w-8 p-0 text-xs ${pNum === matchPagination.page ? 'bg-[#0B3048] text-white' : ''}`}
                                                >
                                                    {pNum}
                                                </Button>
                                            )
                                        })}
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={!matchPagination.hasNextPage || matching}
                                            onClick={() => handleRunMatching(matchPagination.page + 1)}
                                        >
                                            Next
                                        </Button>
                                    </div>
                                </div>
                            )}

                            {/* Candidate Profile Preview Modal */}
                            {previewCandidate && (
                                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                                    <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl space-y-4 text-sm">
                                        <div className="flex items-center justify-between border-b pb-2">
                                            <div>
                                                <h3 className="font-bold text-base text-[#061D29]">{previewCandidate.fullName || previewCandidate.email}</h3>
                                                <p className="text-xs text-slate-500">{previewCandidate.email}</p>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <Badge className={previewCandidate.source === 'REGISTERED' ? 'bg-[#0B3048] text-white' : 'bg-[#B9F12F]/30 text-[#061D29]'}>
                                                    {previewCandidate.source}
                                                </Badge>
                                                {previewCandidate.eligibilityStatus && (
                                                    <Badge variant="outline" className="text-[10px]">{previewCandidate.eligibilityStatus}</Badge>
                                                )}
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                            <div className="p-2 rounded bg-[#FAF9F6] border"><span className="text-slate-500 block">Match Score</span><strong className="text-sm">{previewCandidate.score}%</strong></div>
                                            <div className="p-2 rounded bg-[#FAF9F6] border"><span className="text-slate-500 block">Category</span><strong>{previewCandidate.matchCategory || '—'}</strong></div>
                                            <div className="p-2 rounded bg-[#FAF9F6] border"><span className="text-slate-500 block">Experience</span><strong>{previewCandidate.experienceLabel}</strong></div>
                                            <div className="p-2 rounded bg-[#FAF9F6] border"><span className="text-slate-500 block">Location</span><strong>{previewCandidate.city || previewCandidate.location || 'Unspecified'}</strong></div>
                                        </div>

                                        {previewCandidate.explanation && (
                                            <p className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded border">{previewCandidate.explanation}</p>
                                        )}

                                        {previewCandidate.dimensions && (
                                            <div className="space-y-1.5">
                                                <p className="text-xs font-bold text-[#061D29]">Dimension Breakdown</p>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                                                    {Object.entries(previewCandidate.dimensions).map(([key, dim]: [string, any]) => (
                                                        <div key={key} className={`p-2 rounded border ${dim.applicable ? 'bg-white' : 'bg-slate-50 opacity-60'}`}>
                                                            <div className="flex justify-between font-semibold">
                                                                <span className="capitalize">{key.replace(/([A-Z])/g, ' $1')}</span>
                                                                <span>{dim.applicable ? `${dim.score}% (wt ${dim.weight}%)` : 'N/A'}</span>
                                                            </div>
                                                            <div className="text-slate-500 mt-0.5">{dim.reason}</div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        <div className="text-xs space-y-1">
                                            <p><strong>Matched Keywords:</strong> {(previewCandidate.matchedKeywords || previewCandidate.matchedSkills)?.join(', ') || 'None'}</p>
                                            {previewCandidate.relatedKeywords?.length > 0 && <p><strong>Related Concepts:</strong> {previewCandidate.relatedKeywords.join(', ')}</p>}
                                            <p><strong>Missing Mandatory:</strong> {(previewCandidate.missingMandatory || previewCandidate.missingSkills)?.join(', ') || 'None'}</p>
                                            {previewCandidate.missingPreferred?.length > 0 && <p><strong>Missing Preferred:</strong> {previewCandidate.missingPreferred.join(', ')}</p>}
                                            {previewCandidate.unverifiedRequirements?.length > 0 && (
                                                <p className="text-amber-800"><strong>Requires Verification:</strong> {previewCandidate.unverifiedRequirements.join('; ')}</p>
                                            )}
                                            {previewCandidate.currentRole && <p><strong>Current Role:</strong> {previewCandidate.currentRole} {previewCandidate.currentCompany ? `@ ${previewCandidate.currentCompany}` : ''}</p>}
                                        </div>

                                        {previewCandidate.evidence?.length > 0 && (
                                            <div className="space-y-1.5">
                                                <p className="text-xs font-bold text-[#061D29]">Source Evidence & Provenance</p>
                                                <div className="space-y-1 max-h-40 overflow-y-auto">
                                                    {previewCandidate.evidence.map((ev: any, idx: number) => (
                                                        <div key={idx} className="text-[11px] p-2 rounded border bg-[#FAF9F6] flex items-start gap-2">
                                                            <Badge variant="outline" className="text-[9px] shrink-0">{ev.source}</Badge>
                                                            <span><strong>{ev.term}:</strong> {ev.snippet}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* Recruiter Feedback */}
                                        <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <select
                                                    value={feedbackVerdict}
                                                    onChange={(e) => setFeedbackVerdict(e.target.value)}
                                                    aria-label="Match feedback verdict"
                                                    className="h-8 px-2 rounded border border-slate-200 text-xs bg-white"
                                                >
                                                    <option value="RELEVANT">Relevant candidate</option>
                                                    <option value="NOT_RELEVANT">Not relevant</option>
                                                    <option value="WRONG_QUALIFICATION">Incorrect qualification match</option>
                                                    <option value="WRONG_EXPERIENCE">Incorrect experience match</option>
                                                    <option value="WRONG_SKILL">Incorrect skill match</option>
                                                    <option value="LOCATION_MISMATCH">Location mismatch</option>
                                                    <option value="OTHER">Other reason</option>
                                                </select>
                                                <Button size="sm" variant="outline" disabled={savingFeedback} onClick={handleSaveFeedback} className="h-8 text-xs">
                                                    {savingFeedback ? 'Saving...' : 'Save Feedback'}
                                                </Button>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                {(previewCandidate.resumeUrl || previewCandidate.resumePublicId) ? (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            setResumePreviewTarget({
                                                                url: previewCandidate.resumeUrl,
                                                                publicId: previewCandidate.resumePublicId,
                                                            })
                                                        }
                                                    >
                                                        View Resume
                                                    </Button>
                                                ) : (
                                                    <span className="text-xs text-slate-400 italic">No resume uploaded</span>
                                                )}
                                                <Button size="sm" onClick={() => setPreviewCandidate(null)} className="bg-[#0B3048] text-white">Close</Button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Same-tab reusable ResumePreviewModal (identical to View Application workflow) */}
                            <ResumePreviewModal
                                url={resumePreviewTarget?.url}
                                publicId={resumePreviewTarget?.publicId}
                                open={Boolean(resumePreviewTarget)}
                                onClose={() => setResumePreviewTarget(null)}
                            />
                        </CardContent>
                    </Card>
                )}

                {/* Tab 4: Audit Logs */}
                {activeTab === 'audit' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <Card className="border-slate-200 bg-white">
                            <CardHeader><CardTitle className="text-base">Recent Import Batches</CardTitle></CardHeader>
                            <CardContent className="space-y-2 text-xs">
                                {batches.length === 0 ? <p className="text-slate-500">No import batches yet.</p> : batches.map((b) => (
                                    <div key={b.id} className="p-3 rounded-lg border border-slate-200">
                                        <p className="font-semibold text-[#061D29]">{b.fileName}</p>
                                        <p className="text-slate-600">Inserted: {b.insertedCount} • Dup: {b.duplicateCount} • Invalid: {b.invalidCount}</p>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                        <Card className="border-slate-200 bg-white">
                            <CardHeader><CardTitle className="text-base">Recent Audit Logs</CardTitle></CardHeader>
                            <CardContent className="space-y-2 text-xs">
                                {recentLogs.length === 0 ? <p className="text-slate-500">No audit entries yet.</p> : recentLogs.map((l) => (
                                    <div key={l.id} className="p-3 rounded-lg border border-slate-200 flex justify-between gap-2">
                                        <div>
                                            <span className="font-bold text-[#0B3048]">{l.action}</span> — {l.externalCandidate?.email}
                                        </div>
                                        <span className="text-slate-400 shrink-0">{new Date(l.createdAt).toLocaleDateString()}</span>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </div>
                )}
            </div>
        </div>
    )
}

export default function AdminExternalCandidatesPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center text-sm text-slate-600">Loading Candidate Intelligence...</div>}>
            <AdminExternalCandidatesContent />
        </Suspense>
    )
}
