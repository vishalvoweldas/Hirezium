'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Search, Loader2, UserPlus, ShieldAlert } from 'lucide-react'
import type { ParsedRecipientRow } from '@/lib/excel-parser'

interface DatabaseAudiencePickerProps {
    role: 'ADMIN' | 'RECRUITER'
    onAddRecipients: (rows: ParsedRecipientRow[]) => void
}

export default function DatabaseAudiencePicker({ role, onAddRecipients }: DatabaseAudiencePickerProps) {
    const isAdmin = role === 'ADMIN'
    const [source, setSource] = useState<'REGISTERED' | 'EXTERNAL' | 'BOTH'>(isAdmin ? 'BOTH' : 'REGISTERED')
    const [search, setSearch] = useState('')
    const [city, setCity] = useState('')
    const [qualification, setQualification] = useState('')
    const [company, setCompany] = useState('')
    const [skill, setSkill] = useState('')
    const [noticePeriod, setNoticePeriod] = useState('')
    const [expFilter, setExpFilter] = useState('ALL')
    const [hasResume, setHasResume] = useState('ALL')
    const [lifecycle, setLifecycle] = useState('ALL')
    const [permission, setPermission] = useState('ALL')

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [rows, setRows] = useState<any[]>([])
    const [summary, setSummary] = useState<any>(null)
    const [pagination, setPagination] = useState<any>({ page: 1, pageSize: 25, totalRecords: 0, totalPages: 1, hasNextPage: false, hasPreviousPage: false })
    const [selectedMap, setSelectedMap] = useState<Map<string, any>>(new Map())

    const fetchAudience = async (targetPage = 1) => {
        setLoading(true)
        setError(null)
        try {
            const params = new URLSearchParams({
                source,
                page: String(targetPage),
                limit: '25',
                expFilter,
                hasResume,
                lifecycle,
                permission,
            })
            if (search.trim()) params.set('search', search.trim())
            if (city.trim()) params.set('city', city.trim())
            if (qualification.trim()) params.set('qualification', qualification.trim())
            if (company.trim()) params.set('company', company.trim())
            if (skill.trim()) params.set('skill', skill.trim())
            if (noticePeriod.trim()) params.set('noticePeriod', noticePeriod.trim())

            const res = await fetch(`/api/email/audience?${params.toString()}`, {

            })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error || 'Failed to load candidates')
            setRows(data.data || [])
            setSummary(data.summary || null)
            setPagination(data.pagination || { page: 1, pageSize: 25, totalRecords: 0, totalPages: 1, hasNextPage: false, hasPreviousPage: false })
        } catch (err: any) {
            setError(err?.message || 'Failed to query candidate database')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchAudience(1)
    }, [source, expFilter, hasResume, lifecycle, permission])

    const toggleRow = (r: any) => {
        if (!r.eligibleForCampaign) return
        const next = new Map(selectedMap)
        if (next.has(r.key)) next.delete(r.key)
        else next.set(r.key, r)
        setSelectedMap(next)
    }

    const selectAllEligibleOnPage = () => {
        const next = new Map(selectedMap)
        for (const r of rows) {
            if (r.eligibleForCampaign) next.set(r.key, r)
        }
        setSelectedMap(next)
    }

    const handleAddSelected = () => {
        const items = Array.from(selectedMap.values())
        if (items.length === 0) return
        const mapped: ParsedRecipientRow[] = items.map((c, idx) => ({
            rowNumber: idx + 1,
            name: c.name || '',
            firstName: c.firstName || '',
            middleName: '',
            lastName: c.lastName || '',
            email: c.email,
            normalizedEmail: String(c.email || '').toLowerCase(),
            status: c.name ? 'valid' : 'missing_name',
            issues: c.name ? [] : ['Missing candidate name'],
            extra: {
                audienceSource: c.source,
                ...(c.city ? { location: c.city } : {}),
                ...(c.qualification ? { qualification: c.qualification } : {}),
            },
        }))
        onAddRecipients(mapped)
        setSelectedMap(new Map())
    }

    return (
        <div className="space-y-4">
            {/* Compliance Notice */}
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <span>
                    External candidates without documented contact permission, suppressed/unsubscribed records, and invalid emails are strictly blocked from selection and revalidated again at send time.
                </span>
            </div>

            {/* Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <select value={source} onChange={(e) => setSource(e.target.value as any)} className="h-9 px-2.5 rounded-lg border border-slate-200 text-xs bg-white">
                    <option value="REGISTERED">Registered Candidates</option>
                    {isAdmin && <option value="EXTERNAL">External Candidates</option>}
                    {isAdmin && <option value="BOTH">Both Sources (Deduplicated)</option>}
                </select>
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, phone, org..." className="h-9 text-xs" />
                <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City / Location..." className="h-9 text-xs" />
                <Input value={qualification} onChange={(e) => setQualification(e.target.value)} placeholder="Qualification (e.g. B.Com, B.Sc)..." className="h-9 text-xs" />
                <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Organisation..." className="h-9 text-xs" />
                <Input value={skill} onChange={(e) => setSkill(e.target.value)} placeholder="Skill..." className="h-9 text-xs" />
                <Input value={noticePeriod} onChange={(e) => setNoticePeriod(e.target.value)} placeholder="Notice Period (e.g. Immediate)..." className="h-9 text-xs" />
                <select value={expFilter} onChange={(e) => setExpFilter(e.target.value)} className="h-9 px-2.5 rounded-lg border border-slate-200 text-xs bg-white">
                    <option value="ALL">All Experience</option>
                    <option value="FRESHER">Fresher (0m)</option>
                    <option value="0_6M">0–6 Months</option>
                    <option value="6_12M">6–12 Months</option>
                    <option value="1_2Y">1–2 Years</option>
                    <option value="2_3Y">2–3 Years</option>
                    <option value="3_5Y">3–5 Years</option>
                    <option value="5Y_PLUS">5+ Years</option>
                </select>
                <select value={hasResume} onChange={(e) => setHasResume(e.target.value)} className="h-9 px-2.5 rounded-lg border border-slate-200 text-xs bg-white">
                    <option value="ALL">Any Resume Status</option>
                    <option value="YES">Has Resume</option>
                    <option value="NO">No Resume</option>
                </select>
                <select value={lifecycle} onChange={(e) => setLifecycle(e.target.value)} className="h-9 px-2.5 rounded-lg border border-slate-200 text-xs bg-white">
                    <option value="ALL">All Lifecycle States</option>
                    <option value="REGISTERED">REGISTERED</option>
                    <option value="UNREGISTERED">UNREGISTERED</option>
                    <option value="LINK_PENDING">LINK_PENDING</option>
                </select>
                <select value={permission} onChange={(e) => setPermission(e.target.value)} className="h-9 px-2.5 rounded-lg border border-slate-200 text-xs bg-white">
                    <option value="ALL">All Permission States</option>
                    <option value="PERMITTED">Campaign Eligible Only</option>
                    <option value="NO_PERMISSION">No Contact Permission</option>
                    <option value="UNSUBSCRIBED">Unsubscribed / Suppressed</option>
                </select>
                <Button type="button" size="sm" onClick={() => fetchAudience(1)} disabled={loading} className="h-9 bg-[#0B3048] text-white text-xs">
                    {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <Search className="w-3.5 h-3.5 mr-1" />}
                    Apply Filters
                </Button>
            </div>

            {error && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2 rounded">{error}</p>}

            {/* Summary Strip */}
            {summary && (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-[11px]">
                    <div className="p-2 rounded border bg-[#FAF9F6]">Matching: <strong>{summary.totalMatching}</strong></div>
                    <div className="p-2 rounded border bg-white">Valid Email: <strong>{summary.validEmails}</strong></div>
                    <div className="p-2 rounded border bg-white">Invalid: <strong>{summary.invalidEmails}</strong></div>
                    <div className="p-2 rounded border bg-white">Duplicates: <strong>{summary.duplicates}</strong></div>
                    <div className="p-2 rounded border bg-emerald-50 border-emerald-200">Eligible: <strong>{summary.eligible}</strong></div>
                    <div className="p-2 rounded border bg-amber-50 border-amber-200">No Perm.: <strong>{summary.noPermission}</strong></div>
                    <div className="p-2 rounded border bg-rose-50 border-rose-200">Unsub/Supp: <strong>{summary.unsubscribed}</strong></div>
                </div>
            )}

            {/* Selection Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={selectAllEligibleOnPage} disabled={rows.length === 0}>
                        Select Eligible on Page
                    </Button>
                    {selectedMap.size > 0 && (
                        <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedMap(new Map())}>
                            Clear ({selectedMap.size})
                        </Button>
                    )}
                </div>
                <Button
                    type="button"
                    size="sm"
                    disabled={selectedMap.size === 0}
                    onClick={handleAddSelected}
                    className="bg-[#B9F12F] hover:bg-[#a6dc24] text-[#061D29] font-bold"
                >
                    <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                    Add {selectedMap.size} Selected to Campaign
                </Button>
            </div>

            {/* Preview Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left border-collapse">
                    <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                            <th className="p-2 w-8"></th>
                            <th className="p-2">Source</th>
                            <th className="p-2">Candidate</th>
                            <th className="p-2">Qual / Org</th>
                            <th className="p-2">Location / Exp</th>
                            <th className="p-2">Eligibility</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan={6} className="p-6 text-center text-slate-500">Loading candidates...</td></tr>
                        ) : rows.length === 0 ? (
                            <tr><td colSpan={6} className="p-6 text-center text-slate-500">No candidates match the selected filters.</td></tr>
                        ) : rows.map((r) => (
                            <tr key={r.key} className="border-b border-slate-100">
                                <td className="p-2">
                                    <input
                                        type="checkbox"
                                        checked={selectedMap.has(r.key)}
                                        disabled={!r.eligibleForCampaign}
                                        onChange={() => toggleRow(r)}
                                        aria-label={`Select ${r.email}`}
                                        className="w-4 h-4"
                                    />
                                </td>
                                <td className="p-2">
                                    <Badge className={r.source === 'REGISTERED' ? 'bg-[#0B3048] text-white text-[10px]' : 'bg-[#B9F12F]/30 text-[#061D29] border border-[#B9F12F] text-[10px]'}>
                                        {r.source}
                                    </Badge>
                                </td>
                                <td className="p-2">
                                    <div className="font-semibold text-[#061D29]">{r.name || '—'}</div>
                                    <div className="text-[11px] text-slate-500">{r.email}</div>
                                </td>
                                <td className="p-2 text-[11px] text-slate-600">
                                    <div>{r.qualification || '—'}</div>
                                    {r.currentCompany && <div className="text-slate-400">{r.currentCompany}</div>}
                                </td>
                                <td className="p-2 text-[11px] text-slate-600">
                                    {r.city || 'Unspecified'} • {r.experienceLabel}
                                </td>
                                <td className="p-2">
                                    {r.eligibleForCampaign ? (
                                        <Badge className="bg-emerald-100 text-emerald-900 border-emerald-200 text-[10px]">Eligible</Badge>
                                    ) : (
                                        <Badge className="bg-rose-100 text-rose-800 border-rose-200 text-[10px]">{r.exclusionReason || 'Excluded'}</Badge>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            {pagination.totalRecords > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span>
                        Showing {(pagination.page - 1) * pagination.pageSize + 1}–{Math.min(pagination.page * pagination.pageSize, pagination.totalRecords)} of <strong>{pagination.totalRecords}</strong> • Page {pagination.page} of {pagination.totalPages}
                    </span>
                    <div className="flex items-center gap-1.5">
                        <Button type="button" size="sm" variant="outline" disabled={!pagination.hasPreviousPage || loading} onClick={() => fetchAudience(pagination.page - 1)}>Previous</Button>
                        <Button type="button" size="sm" variant="outline" disabled={!pagination.hasNextPage || loading} onClick={() => fetchAudience(pagination.page + 1)}>Next</Button>
                    </div>
                </div>
            )}
        </div>
    )
}
