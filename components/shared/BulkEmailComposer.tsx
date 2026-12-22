'use client'

import { useState, useRef, useMemo, useEffect } from 'react'
import Link from 'next/link'
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { sanitizeEmailHtml } from '@/lib/html-sanitize'
import { Badge } from '@/components/ui/badge'
import {
    Upload,
    FileSpreadsheet,
    Send,
    ArrowLeft,
    CheckCircle2,
    AlertCircle,
    AlertTriangle,
    X,
    Mail,
    Users,
    Loader2,
    Sparkles,
    Download,
    Edit2,
    Check,
    Monitor,
    Smartphone,
    Eye,
    Trash2,
} from 'lucide-react'
import {
    parseWorkbookSheet,
    applyColumnMapping,
    generateSampleExcelArrayBuffer,
    isValidEmailAddress,
    type ColumnMapping,
    type ParsedWorkbookSheet,
    type ParsedRecipientRow,
} from '@/lib/excel-parser'
import {
    renderPersonalizedText,
    findUnsupportedPlaceholders,
    renderBulkMessageHtml,
    formatCtaDirective,
    parseCtaDirective,
    type CtaButtonConfig,
} from '@/lib/email-format'
import { useToast } from '@/components/shared/ToastProvider'
import DatabaseAudiencePicker from '@/components/shared/DatabaseAudiencePicker'
import CtaButtonBuilder from '@/components/shared/CtaButtonBuilder'

interface BulkEmailComposerProps {
    role: 'ADMIN' | 'RECRUITER'
    backHref: string
    backLabel: string
    secondaryLinkHref?: string
    secondaryLinkLabel?: string
}

interface CampaignSummary {
    campaignId: string
    status: string
    totalImported: number
    validCount: number
    queued: number
    accepted: number
    failed: number
    skipped: number
    optedOutCount: number
    missingNameCount: number
    invalidCount: number
    duplicateCount: number
    unauthorizedCount: number
    unsupportedPlaceholders?: string[]
}

export default function BulkEmailComposer({
    role,
    backHref,
    backLabel,
    secondaryLinkHref,
    secondaryLinkLabel,
}: BulkEmailComposerProps) {
    const { showToast } = useToast()
    const fileInputRef = useRef<HTMLInputElement>(null)

    const [file, setFile] = useState<File | null>(null)
    const [audienceMode, setAudienceMode] = useState<'excel' | 'database'>('excel')
    const [workbookBuffer, setWorkbookBuffer] = useState<ArrayBuffer | null>(null)
    const [draftJob, setDraftJob] = useState<any | null>(null)
    const [draftExcludedCount, setDraftExcludedCount] = useState<number>(0)
    const [sheetData, setSheetData] = useState<ParsedWorkbookSheet | null>(null)

    useEffect(() => {
        if (typeof window === 'undefined' || role !== 'ADMIN') return
        const params = new URLSearchParams(window.location.search)
        const draftId = params.get('draftId')
        if (!draftId) return
        const loadDraft = async () => {
            try {
                const res = await fetch(`/api/admin/campaigns/draft?id=${encodeURIComponent(draftId)}`, {

                })
                if (!res.ok) return
                const data = await res.json()
                const draft = data.draft
                const eligible: any[] = draft?.recipientSnapshot?.eligible || []
                const excluded: any[] = draft?.recipientSnapshot?.excluded || []
                setDraftExcludedCount(excluded.length)
                if (data.job) setDraftJob(data.job)
                if (draft?.subject) setSubject(draft.subject)
                if (draft?.bodyTemplate) setBody(draft.bodyTemplate)
                setMapping({ fullName: 'name', firstName: 'firstName', middleName: null, lastName: 'lastName', email: 'email' })
                setRows(
                    eligible.map((c, idx) => ({
                        rowNumber: idx + 1,
                        name: c.name || '',
                        firstName: c.firstName || '',
                        middleName: '',
                        lastName: c.lastName || '',
                        email: c.email,
                        normalizedEmail: String(c.email || '').toLowerCase(),
                        status: c.name ? 'valid' : 'missing_name',
                        issues: c.name ? [] : ['Missing candidate name'],
                        extra: (data.job
                            ? {
                                jobTitle: String(data.job.title || ''),
                                companyName: String(data.job.companyName || ''),
                                jobLocation: String(data.job.location || ''),
                                jobType: String(data.job.jobType || '').replace('_', ' '),
                                experienceRequired: String(data.job.experience || ''),
                                applyUrl: `${window.location.origin}/jobs/${data.job.id}`,
                            }
                            : {}) as Record<string, string>,
                    }))
                )
                showToast(`Loaded ${eligible.length} eligible matched candidate(s) (${excluded.length} excluded).`, 'success')
            } catch (err) {
                console.error('Failed to load campaign draft:', err)
            }
        }
        loadDraft()
    }, [role])
    const [mapping, setMapping] = useState<ColumnMapping>({
        fullName: null,
        firstName: null,
        middleName: null,
        lastName: null,
        email: null,
    })
    const [rows, setRows] = useState<ParsedRecipientRow[]>([])
    const [parsing, setParsing] = useState(false)

    // Inline row editing state
    const [editingRowIdx, setEditingRowIdx] = useState<number | null>(null)
    const [editName, setEditName] = useState('')
    const [editEmail, setEditEmail] = useState('')

    // Composer state
    const [subject, setSubject] = useState('')
    const [body, setBody] = useState('')
    const [allowGenericGreeting, setAllowGenericGreeting] = useState(false)
    const [ctaModalOpen, setCtaModalOpen] = useState(false)
    const [editingCtaLineIdx, setEditingCtaLineIdx] = useState<number | null>(null)
    const [editingCtaConfig, setEditingCtaConfig] = useState<CtaButtonConfig | null>(null)

    const insertedCtas = useMemo(() => {
        const lines = body.replace(/\r\n/g, '\n').split('\n')
        const items: Array<{ lineIdx: number; config: CtaButtonConfig }> = []
        lines.forEach((line, idx) => {
            const parsed = parseCtaDirective(line)
            if (parsed) items.push({ lineIdx: idx, config: parsed })
        })
        return items
    }, [body])

    const handleSaveCta = (cfg: CtaButtonConfig) => {
        const slug = cfg.text.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'cta'
        const withId: CtaButtonConfig = {
            ...cfg,
            id: cfg.id || `${slug}_${insertedCtas.length + 1}`,
        }
        const directive = formatCtaDirective(withId)
        if (editingCtaLineIdx !== null) {
            const lines = body.replace(/\r\n/g, '\n').split('\n')
            lines[editingCtaLineIdx] = directive
            setBody(lines.join('\n'))
        } else {
            setBody((prev) => `${prev}${prev && !prev.endsWith('\n') ? '\n\n' : ''}${directive}\n`)
        }
        setEditingCtaLineIdx(null)
        setEditingCtaConfig(null)
    }

    const handleDeleteCta = (lineIdx: number) => {
        const lines = body.replace(/\r\n/g, '\n').split('\n')
        lines.splice(lineIdx, 1)
        setBody(lines.join('\n'))
    }

    const handleDuplicateCta = (cfg: CtaButtonConfig) => {
        const slug = cfg.text.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'cta'
        const directive = formatCtaDirective({ ...cfg, id: `${slug}_${insertedCtas.length + 1}` })
        setBody((prev) => `${prev}${prev && !prev.endsWith('\n') ? '\n\n' : ''}${directive}\n`)
    }

    // Live preview state
    const [previewIdx, setPreviewIdx] = useState(0)
    const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop')

    // Test email state
    const [testRecipient, setTestRecipient] = useState('')
    const [sendingTest, setSendingTest] = useState(false)

    // Confirmation & send state
    const [showConfirmDialog, setShowConfirmDialog] = useState(false)
    const [sending, setSending] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [summary, setSummary] = useState<CampaignSummary | null>(null)

    const recomputeRows = (rawRows: ParsedWorkbookSheet['rawRows'], nextMapping: ColumnMapping) => {
        const mapped = applyColumnMapping(rawRows, nextMapping)
        setRows(mapped.rows)
        setPreviewIdx(0)
        setEditingRowIdx(null)
    }

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0]
        if (!selectedFile) return

        setParsing(true)
        setError(null)
        setSummary(null)

        try {
            const buffer = await selectedFile.arrayBuffer()
            const parsed = parseWorkbookSheet(buffer)
            setFile(selectedFile)
            setWorkbookBuffer(buffer)
            setSheetData(parsed)
            setMapping(parsed.detectedMapping)
            recomputeRows(parsed.rawRows, parsed.detectedMapping)
        } catch (err: any) {
            console.error('File parsing error:', err)
            setError(err?.message || 'Failed to parse spreadsheet. Please upload a valid .xlsx, .xls, or .csv file.')
            setSheetData(null)
            setRows([])
        } finally {
            setParsing(false)
        }
    }

    const handleSheetChange = (nextSheetName: string) => {
        if (!workbookBuffer) return
        try {
            const parsed = parseWorkbookSheet(workbookBuffer, nextSheetName)
            setSheetData(parsed)
            setMapping(parsed.detectedMapping)
            recomputeRows(parsed.rawRows, parsed.detectedMapping)
            setError(null)
        } catch (err: any) {
            setError(err?.message || 'Failed to read selected worksheet.')
        }
    }

    const handleMappingChange = (field: keyof ColumnMapping, value: string) => {
        const nextMapping: ColumnMapping = {
            ...mapping,
            [field]: value === '__NONE__' ? null : value,
        }
        setMapping(nextMapping)
        if (sheetData) {
            recomputeRows(sheetData.rawRows, nextMapping)
        }
    }

    const handleDownloadSample = () => {
        const buf = generateSampleExcelArrayBuffer()
        const blob = new Blob([buf], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = 'hirezium-bulk-email-sample.xlsx'
        a.click()
        URL.revokeObjectURL(url)
    }

    const handleClearFile = () => {
        setFile(null)
        setWorkbookBuffer(null)
        setSheetData(null)
        setRows([])
        setMapping({ fullName: null, firstName: null, middleName: null, lastName: null, email: null })
        setError(null)
        setSummary(null)
        setEditingRowIdx(null)
        if (fileInputRef.current) fileInputRef.current.value = ''
    }

    const startEditRow = (idx: number) => {
        setEditingRowIdx(idx)
        setEditName(rows[idx].name)
        setEditEmail(rows[idx].email)
    }

    const saveEditRow = (idx: number) => {
        const nextRows = [...rows]
        const trimmedName = editName.trim()
        const trimmedEmail = editEmail.trim()
        const normEmail = trimmedEmail.toLowerCase()
        const parts = trimmedName ? trimmedName.split(/\s+/) : []

        const duplicateElsewhere = nextRows.some(
            (r, i) => i !== idx && r.normalizedEmail === normEmail && normEmail !== ''
        )

        let status: ParsedRecipientRow['status'] = 'valid'
        const issues: string[] = []
        if (!trimmedName && !trimmedEmail) {
            status = 'empty'
            issues.push('Empty row')
        } else if (!trimmedEmail || !isValidEmailAddress(normEmail)) {
            status = 'invalid_email'
            issues.push(trimmedEmail ? 'Invalid email format' : 'Missing email address')
            if (!trimmedName) issues.push('Missing candidate name')
        } else if (duplicateElsewhere) {
            status = 'duplicate'
            issues.push('Duplicate email address')
        } else if (!trimmedName) {
            status = 'missing_name'
            issues.push('Missing candidate name')
        }

        nextRows[idx] = {
            ...nextRows[idx],
            name: trimmedName,
            firstName: parts[0] || '',
            lastName: parts.length > 1 ? parts.slice(1).join(' ') : '',
            email: trimmedEmail,
            normalizedEmail: normEmail,
            status,
            issues,
        }

        setRows(nextRows)
        setEditingRowIdx(null)
    }

    const removeRow = (idx: number) => {
        const next = rows.filter((_, i) => i !== idx)
        setRows(next)
        if (previewIdx >= next.length) {
            setPreviewIdx(Math.max(0, next.length - 1))
        }
    }

    const counts = useMemo(() => {
        let valid = 0
        let missingName = 0
        let invalidEmail = 0
        let duplicate = 0
        let empty = 0
        for (const r of rows) {
            if (r.status === 'valid') valid++
            else if (r.status === 'missing_name') missingName++
            else if (r.status === 'invalid_email') invalidEmail++
            else if (r.status === 'duplicate') duplicate++
            else if (r.status === 'empty') empty++
        }
        return { total: rows.length, valid, missingName, invalidEmail, duplicate, empty }
    }, [rows])

    const sendableRows = useMemo(() => {
        return rows.filter(
            (r) => r.status === 'valid' || (allowGenericGreeting && r.status === 'missing_name')
        )
    }, [rows, allowGenericGreeting])

    const extraColumnKeys = useMemo(() => {
        const keys = new Set<string>()
        for (const r of rows) {
            Object.keys(r.extra || {}).forEach((k) => keys.add(k))
        }
        return Array.from(keys)
    }, [rows])

    const unsupportedPlaceholders = useMemo(() => {
        return findUnsupportedPlaceholders(`${subject}\n${body}`, extraColumnKeys)
    }, [subject, body, extraColumnKeys])

    const sampleRow = useMemo(
        () =>
            sendableRows[previewIdx] ||
            rows[previewIdx] ||
            rows[0] || {
                name: 'Aarav Sharma',
                firstName: 'Aarav',
                lastName: 'Sharma',
                email: 'aarav.sharma@example.com',
                extra: {},
            },
        [sendableRows, rows, previewIdx]
    )

    const renderedSubject = useMemo(
        () => renderPersonalizedText(subject || 'Your Subject Line', sampleRow, { allowGenericGreeting }),
        [subject, sampleRow, allowGenericGreeting]
    )
    const renderedBodyText = useMemo(
        () => renderPersonalizedText(body || 'Hi {{name}},\n\nWrite your message here.', sampleRow, { allowGenericGreeting }),
        [body, sampleRow, allowGenericGreeting]
    )
    const renderedBodyHtml = useMemo(() => renderBulkMessageHtml(renderedBodyText), [renderedBodyText])

    const insertPlaceholder = (tag: string) => {
        setBody((prev) => `${prev}${prev && !prev.endsWith(' ') && !prev.endsWith('\n') ? ' ' : ''}{{${tag}}}`)
    }

    const handleSendTestEmail = async () => {
        const target = testRecipient.trim()
        if (!target || !isValidEmailAddress(target)) {
            showToast('Please enter a valid test email address', 'error')
            return
        }
        if (!subject.trim() || !body.trim()) {
            showToast('Please enter both a subject and message body first', 'error')
            return
        }
        setSendingTest(true)
        try {
            const res = await fetch('/api/email/bulk', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    testRecipient: target,
                    sampleRecipient: {
                        name: sampleRow.name,
                        firstName: sampleRow.firstName,
                        lastName: sampleRow.lastName,
                        email: sampleRow.email,
                        extra: sampleRow.extra,
                    },
                    subject,
                    body,
                    allowGenericGreeting,
                }),
            })
            const data = await res.json()
            if (res.ok && data.success) {
                showToast(`Test email accepted by SMTP for ${target}`, 'success')
            } else {
                showToast(data.error || 'Test email failed', 'error')
            }
        } catch {
            showToast('Failed to send test email', 'error')
        } finally {
            setSendingTest(false)
        }
    }

    const handleDispatchCampaign = async () => {
        setShowConfirmDialog(false)
        setSending(true)
        setError(null)
        setSummary(null)

        try {
            const payloadCandidates = rows
                .filter((r) => r.status !== 'empty')
                .map((r) => ({
                    name: r.name,
                    firstName: r.firstName,
                    middleName: r.middleName,
                    lastName: r.lastName,
                    email: r.email,
                    extra: r.extra,
                }))

            const res = await fetch('/api/email/bulk', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    candidates: payloadCandidates,
                    subject,
                    body,
                    allowGenericGreeting,
                    ...(draftJob?.id ? { jobId: draftJob.id } : {}),
                }),
            })

            const data = await res.json()
            if (!res.ok) {
                throw new Error(data.error || 'Failed to dispatch campaign.')
            }

            setSummary({
                campaignId: data.campaignId,
                status: data.status,
                totalImported: data.totalImported ?? rows.length,
                validCount: data.validCount ?? sendableRows.length,
                queued: data.queued ?? 0,
                accepted: data.accepted ?? data.sent ?? 0,
                failed: data.failed ?? 0,
                skipped: data.skipped ?? 0,
                optedOutCount: data.optedOutCount ?? 0,
                missingNameCount: data.missingNameCount ?? counts.missingName,
                invalidCount: data.invalidCount ?? counts.invalidEmail,
                duplicateCount: data.duplicateCount ?? counts.duplicate,
                unauthorizedCount: data.unauthorizedCount ?? 0,
                unsupportedPlaceholders: data.unsupportedPlaceholders,
            })
            showToast('Campaign processing completed. Review summary below.', 'success')
        } catch (err: any) {
            setError(err.message || 'An error occurred while dispatching emails.')
            showToast(err.message || 'Campaign dispatch failed', 'error')
        } finally {
            setSending(false)
        }
    }

    const handleAddDatabaseRecipients = (incoming: ParsedRecipientRow[]) => {
        const existingEmails = new Set(rows.map((r) => r.normalizedEmail).filter(Boolean))
        let added = 0
        let dupes = 0
        const nextRows = [...rows]
        for (const r of incoming) {
            if (!r.normalizedEmail || existingEmails.has(r.normalizedEmail)) {
                dupes++
                continue
            }
            existingEmails.add(r.normalizedEmail)
            nextRows.push({ ...r, rowNumber: nextRows.length + 1 })
            added++
        }
        setRows(nextRows)
        if (!mapping.email) {
            setMapping({ fullName: 'name', firstName: 'firstName', middleName: null, lastName: 'lastName', email: 'email' })
        }
        showToast(
            `Added ${added} eligible candidate(s) to campaign${dupes > 0 ? ` (${dupes} duplicate skipped)` : ''}.`,
            'success'
        )
    }

    const canOpenConfirm =
        subject.trim().length > 0 &&
        body.trim().length > 0 &&
        sendableRows.length > 0 &&
        (audienceMode === 'database' || mapping.email !== null) &&
        !(counts.missingName > 0 && !allowGenericGreeting)

    return (
        <div className="min-h-screen bg-[#FAF9F6] pb-16">
            {/* Top Bar */}
            <nav className="bg-[#061D29] border-b border-white/10 sticky top-0 z-30 shadow-xs">
                <div className="container mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                        <Link
                            href={backHref}
                            className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#FAF9F6] hover:text-[#B9F12F] transition-colors shrink-0"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            <span className="hidden sm:inline">{backLabel}</span>
                        </Link>
                        <span className="text-white/30 hidden sm:inline">|</span>
                        <span className="text-sm sm:text-lg font-heading font-bold text-white flex items-center gap-2 truncate">
                            <Mail className="w-4 h-4 text-[#B9F12F] shrink-0" />
                            Bulk Email Campaigns
                        </span>
                    </div>
                    {secondaryLinkHref && secondaryLinkLabel && (
                        <Link href={secondaryLinkHref} className="shrink-0">
                            <Button
                                size="sm"
                                variant="outline"
                                className="bg-white/10 hover:bg-white/15 text-[#FAF9F6] border-white/20 text-xs min-h-[38px]"
                            >
                                {secondaryLinkLabel}
                            </Button>
                        </Link>
                    )}
                </div>
            </nav>

            <div className="container mx-auto px-4 py-6 sm:py-8 max-w-6xl space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#B9F12F]/25 text-[#061D29] text-xs font-bold uppercase tracking-wider mb-2">
                            <Sparkles className="w-3.5 h-3.5" />
                            {role === 'ADMIN' ? 'Admin Outbound Email' : 'Recruiter Candidate Email'}
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#061D29]">
                            Personalized Bulk Email Composer
                        </h1>
                        <p className="text-sm text-slate-600 mt-1">
                            Upload Excel/CSV lists, verify column mappings, preview personalized messages, and track SMTP acceptance.
                        </p>
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleDownloadSample}
                        className="min-h-[44px] border-[#0B3048]/30 text-[#0B3048] shrink-0"
                    >
                        <Download className="w-4 h-4 mr-2" />
                        Download Sample Excel
                    </Button>
                </div>

                {/* Draft job context banner when launched from Matching */}
                {draftJob && (
                    <div className="p-4 rounded-xl bg-[#0B3048] text-[#FAF9F6] border border-[#B9F12F]/40 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                        <div>
                            <span className="font-bold text-[#B9F12F]">Matched Job Campaign:</span>{' '}
                            <span className="font-semibold">{draftJob.title}</span> at {draftJob.companyName} ({draftJob.location})
                        </div>
                        {draftExcludedCount > 0 && (
                            <Badge className="bg-amber-100 text-amber-900 border-amber-200 text-xs">
                                {draftExcludedCount} ineligible excluded
                            </Badge>
                        )}
                    </div>
                )}

                {/* Error Alert */}
                {error && (
                    <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3">
                        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                        <p className="text-sm text-rose-800">{error}</p>
                    </div>
                )}

                {/* Campaign Summary Card */}
                {summary && (
                    <Card className="border-emerald-300 bg-emerald-50/50">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-lg text-[#061D29] flex items-center gap-2">
                                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                                Campaign Summary ({summary.status})
                            </CardTitle>
                            <CardDescription className="text-xs text-slate-600">
                                Campaign ID: <span className="font-mono">{summary.campaignId}</span> — SMTP acceptance confirms relay handoff; inbox delivery depends on recipient mail servers.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
                                <div className="p-3 bg-white rounded-lg border border-slate-200">
                                    <div className="text-xl font-bold text-[#061D29]">{summary.totalImported}</div>
                                    <div className="text-[11px] text-slate-500">Imported</div>
                                </div>
                                <div className="p-3 bg-white rounded-lg border border-slate-200">
                                    <div className="text-xl font-bold text-[#0B3048]">{summary.queued}</div>
                                    <div className="text-[11px] text-slate-500">Queued</div>
                                </div>
                                <div className="p-3 bg-white rounded-lg border border-emerald-200">
                                    <div className="text-xl font-bold text-emerald-700">{summary.accepted}</div>
                                    <div className="text-[11px] text-slate-500">Accepted (SMTP)</div>
                                </div>
                                <div className="p-3 bg-white rounded-lg border border-rose-200">
                                    <div className="text-xl font-bold text-rose-700">{summary.failed}</div>
                                    <div className="text-[11px] text-slate-500">Failed</div>
                                </div>
                                <div className="p-3 bg-white rounded-lg border border-amber-200">
                                    <div className="text-xl font-bold text-amber-700">{summary.skipped + summary.optedOutCount}</div>
                                    <div className="text-[11px] text-slate-500">Skipped / Opt-out</div>
                                </div>
                                <div className="p-3 bg-white rounded-lg border border-slate-200">
                                    <div className="text-xl font-bold text-slate-600">{summary.duplicateCount + summary.invalidCount}</div>
                                    <div className="text-[11px] text-slate-500">Invalid / Dup</div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Step 1: Upload & Column Mapping */}
                <Card className="border-slate-200 bg-white">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-lg text-[#061D29] flex items-center gap-2">
                            <FileSpreadsheet className="w-5 h-5 text-[#0B3048]" />
                            1. Upload Spreadsheet & Map Columns
                        </CardTitle>
                        <CardDescription className="text-xs sm:text-sm">
                            Choose Option A to upload an Excel/CSV list, or Option B to select eligible candidates directly from the Hirezium database.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-5">
                        {/* Audience Source Selector */}
                        <div className="flex flex-wrap gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200 w-fit">
                            <Button
                                type="button"
                                size="sm"
                                variant={audienceMode === 'excel' ? 'default' : 'ghost'}
                                onClick={() => setAudienceMode('excel')}
                                className={audienceMode === 'excel' ? 'bg-[#061D29] text-[#B9F12F]' : 'text-[#0B3048]'}
                            >
                                <FileSpreadsheet className="w-4 h-4 mr-1.5" />
                                Option A: Upload Excel File
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={audienceMode === 'database' ? 'default' : 'ghost'}
                                onClick={() => setAudienceMode('database')}
                                className={audienceMode === 'database' ? 'bg-[#061D29] text-[#B9F12F]' : 'text-[#0B3048]'}
                            >
                                <Users className="w-4 h-4 mr-1.5" />
                                Option B: Select from Hirezium Database
                            </Button>
                        </div>

                        {audienceMode === 'database' && (
                            <DatabaseAudiencePicker
                                role={role}
                                onAddRecipients={handleAddDatabaseRecipients}
                            />
                        )}

                        {audienceMode === 'excel' && (!file ? (
                            <label className="block border-2 border-dashed border-slate-300 hover:border-[#0B3048] bg-[#FAF9F6] rounded-xl p-8 text-center cursor-pointer transition-colors">
                                <Upload className="w-8 h-8 text-[#0B3048] mx-auto mb-2" />
                                <p className="text-sm font-semibold text-[#061D29]">
                                    Tap or click to upload spreadsheet
                                </p>
                                <p className="text-xs text-slate-500 mt-1">.xlsx, .xls, or .csv</p>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".xlsx,.xls,.csv"
                                    className="hidden"
                                    onChange={handleFileChange}
                                />
                            </label>
                        ) : (
                            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-[#FAF9F6]">
                                <div className="flex items-center gap-3 min-w-0">
                                    <FileSpreadsheet className="w-6 h-6 text-[#0B3048] shrink-0" />
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold text-[#061D29] truncate">{file.name}</p>
                                        <p className="text-xs text-slate-500">
                                            {(file.size / 1024).toFixed(1)} KB • {sheetData?.totalRawRows ?? 0} row(s) detected • {sheetData?.headers.length ?? 0} column(s)
                                        </p>
                                    </div>
                                </div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleClearFile}
                                    className="text-slate-600 hover:text-rose-600 min-h-[40px]"
                                >
                                    <X className="w-4 h-4 mr-1" /> Remove File
                                </Button>
                            </div>
                        ))}

                        {parsing && (
                            <div className="flex items-center justify-center gap-2 py-4 text-sm text-slate-600">
                                <Loader2 className="w-4 h-4 animate-spin text-[#0B3048]" />
                                Parsing spreadsheet...
                            </div>
                        )}

                        {sheetData && (
                            <div className="space-y-4 pt-2 border-t border-slate-100">
                                {sheetData.sheetNames.length > 1 && (
                                    <div className="max-w-xs">
                                        <Label className="text-xs font-semibold text-[#061D29]">Select Worksheet</Label>
                                        <select
                                            value={sheetData.selectedSheet}
                                            onChange={(e) => handleSheetChange(e.target.value)}
                                            className="w-full h-11 px-3 mt-1 rounded-lg border border-slate-200 bg-white text-sm"
                                        >
                                            {sheetData.sheetNames.map((name) => (
                                                <option key={name} value={name}>{name}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                                    {(
                                        [
                                            { key: 'fullName', label: 'Full Name' },
                                            { key: 'firstName', label: 'First Name' },
                                            { key: 'middleName', label: 'Middle Name' },
                                            { key: 'lastName', label: 'Last Name' },
                                            { key: 'email', label: 'Email Address *' },
                                        ] as Array<{ key: keyof ColumnMapping; label: string }>
                                    ).map((field) => (
                                        <div key={field.key}>
                                            <Label className="text-xs font-semibold text-[#061D29]">{field.label}</Label>
                                            <select
                                                value={mapping[field.key] || '__NONE__'}
                                                onChange={(e) => handleMappingChange(field.key, e.target.value)}
                                                className={`w-full h-11 px-2.5 mt-1 rounded-lg border text-sm bg-white ${
                                                    field.key === 'email' && !mapping.email
                                                        ? 'border-rose-400'
                                                        : 'border-slate-200'
                                                }`}
                                            >
                                                <option value="__NONE__">— Not mapped —</option>
                                                {sheetData.headers.map((h) => (
                                                    <option key={h} value={h}>{h}</option>
                                                ))}
                                            </select>
                                        </div>
                                    ))}
                                </div>

                                {!mapping.email && (
                                    <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                                        <AlertTriangle className="w-4 h-4 shrink-0" />
                                        Please map the Email Address column to continue.
                                    </div>
                                )}

                                {/* Summary badges */}
                                <div className="flex flex-wrap gap-2 text-xs">
                                    <Badge className="bg-emerald-100 text-emerald-900 border border-emerald-200">Valid: {counts.valid}</Badge>
                                    <Badge className="bg-amber-100 text-amber-900 border border-amber-200">Missing Name: {counts.missingName}</Badge>
                                    <Badge className="bg-rose-100 text-rose-900 border border-rose-200">Invalid Email: {counts.invalidEmail}</Badge>
                                    <Badge className="bg-slate-200 text-slate-800">Duplicate: {counts.duplicate}</Badge>
                                    {counts.empty > 0 && <Badge variant="outline">Empty: {counts.empty}</Badge>}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Recipient Preview & Inline Edit Table */}
                {rows.length > 0 && (
                    <Card className="border-slate-200 bg-white overflow-hidden">
                        <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
                            <CardTitle className="text-base sm:text-lg text-[#061D29] flex items-center gap-2">
                                <Users className="w-5 h-5 text-[#0B3048]" />
                                Recipient Preview ({rows.length})
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                            <div className="overflow-x-auto max-h-80 overflow-y-auto">
                                <table className="w-full text-xs sm:text-sm text-left border-collapse">
                                    <thead className="bg-[#FAF9F6] border-y border-slate-200 sticky top-0 z-10">
                                        <tr>
                                            <th className="py-2.5 px-3 font-semibold text-[#061D29]">Row</th>
                                            <th className="py-2.5 px-3 font-semibold text-[#061D29]">Name</th>
                                            <th className="py-2.5 px-3 font-semibold text-[#061D29]">Email</th>
                                            <th className="py-2.5 px-3 font-semibold text-[#061D29]">Status</th>
                                            <th className="py-2.5 px-3 font-semibold text-[#061D29] text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {rows.map((r, idx) => (
                                            <tr
                                                key={`${r.rowNumber}-${idx}`}
                                                className={`border-b border-slate-100 ${
                                                    r.status === 'invalid_email'
                                                        ? 'bg-rose-50/50'
                                                        : r.status === 'missing_name'
                                                            ? 'bg-amber-50/50'
                                                            : r.status === 'duplicate'
                                                                ? 'bg-slate-50'
                                                                : ''
                                                }`}
                                            >
                                                <td className="py-2 px-3 text-slate-500 font-mono">{r.rowNumber}</td>
                                                <td className="py-2 px-3">
                                                    {editingRowIdx === idx ? (
                                                        <Input
                                                            value={editName}
                                                            onChange={(e) => setEditName(e.target.value)}
                                                            placeholder="Full name"
                                                            className="h-9 text-sm min-w-[140px]"
                                                        />
                                                    ) : (
                                                        <span className={r.name ? 'font-medium text-[#061D29]' : 'text-amber-700 italic'}>
                                                            {r.name || 'Missing'}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-2 px-3">
                                                    {editingRowIdx === idx ? (
                                                        <Input
                                                            value={editEmail}
                                                            onChange={(e) => setEditEmail(e.target.value)}
                                                            placeholder="email@example.com"
                                                            className="h-9 text-sm min-w-[180px]"
                                                        />
                                                    ) : (
                                                        <span className="text-slate-700 break-all">{r.email || '—'}</span>
                                                    )}
                                                </td>
                                                <td className="py-2 px-3 whitespace-nowrap">
                                                    <Badge
                                                        variant="outline"
                                                        className={
                                                            r.status === 'valid'
                                                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                                                : r.status === 'missing_name'
                                                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                                    : r.status === 'invalid_email'
                                                                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                                                                        : 'bg-slate-100 text-slate-700 border-slate-300'
                                                        }
                                                    >
                                                        {r.status.replace('_', ' ')}
                                                    </Badge>
                                                </td>
                                                <td className="py-2 px-3 text-right whitespace-nowrap">
                                                    {editingRowIdx === idx ? (
                                                        <div className="inline-flex gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => saveEditRow(idx)}
                                                                aria-label="Save row"
                                                                className="p-2 rounded text-emerald-700 hover:bg-emerald-50"
                                                            >
                                                                <Check className="w-4 h-4" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setEditingRowIdx(null)}
                                                                aria-label="Cancel edit"
                                                                className="p-2 rounded text-slate-500 hover:bg-slate-100"
                                                            >
                                                                <X className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="inline-flex gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => startEditRow(idx)}
                                                                aria-label={`Edit row ${r.rowNumber}`}
                                                                className="p-2 rounded text-[#0B3048] hover:bg-slate-100"
                                                            >
                                                                <Edit2 className="w-4 h-4" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => removeRow(idx)}
                                                                aria-label={`Remove row ${r.rowNumber}`}
                                                                className="p-2 rounded text-rose-600 hover:bg-rose-50"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {counts.missingName > 0 && (
                                <div className="p-3.5 bg-amber-50 border-t border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                                    <span>
                                        <strong>{counts.missingName}</strong> row(s) are missing a candidate name. Edit them above or approve a generic greeting (&quot;Candidate&quot;).
                                    </span>
                                    <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={allowGenericGreeting}
                                            onChange={(e) => setAllowGenericGreeting(e.target.checked)}
                                            className="w-4 h-4"
                                        />
                                        Allow generic greeting
                                    </label>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                )}

                {/* Step 2: Compose & Live Personalized Preview */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <Card className="lg:col-span-6 border-slate-200 bg-white">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-lg text-[#061D29] flex items-center gap-2">
                                <Mail className="w-5 h-5 text-[#0B3048]" />
                                2. Compose Message
                            </CardTitle>
                            <CardDescription className="text-xs">
                                Supports paragraphs, **bold**, *italic*, bullet/numbered lists, and [links](https://...).
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div>
                                <Label htmlFor="bulk-subject" className="text-xs font-semibold text-[#061D29]">
                                    Subject Line *
                                </Label>
                                <Input
                                    id="bulk-subject"
                                    value={subject}
                                    onChange={(e) => setSubject(e.target.value)}
                                    placeholder="e.g. Opportunity for {{name}} at Hirezium"
                                    className="text-base min-h-[44px] mt-1"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <Label htmlFor="bulk-body" className="text-xs font-semibold text-[#061D29]">
                                        Message Body *
                                    </Label>
                                    <div className="flex flex-wrap gap-1.5">
                                        {['name', 'firstName', 'lastName', 'email'].map((tag) => (
                                            <button
                                                key={tag}
                                                type="button"
                                                onClick={() => insertPlaceholder(tag)}
                                                className="text-[11px] font-mono px-2 py-1 rounded bg-[#0B3048]/10 text-[#0B3048] hover:bg-[#0B3048] hover:text-white transition-colors"
                                            >
                                                {`{{${tag}}}`}
                                            </button>
                                        ))}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditingCtaLineIdx(null)
                                                setEditingCtaConfig(null)
                                                setCtaModalOpen(true)
                                            }}
                                            className="text-[11px] font-bold px-2.5 py-1 rounded bg-[#B9F12F] text-[#061D29] hover:bg-[#a6dc24] transition-colors"
                                        >
                                            + Insert CTA Button
                                        </button>
                                    </div>
                                </div>
                                <Textarea
                                    id="bulk-body"
                                    rows={11}
                                    value={body}
                                    onChange={(e) => setBody(e.target.value)}
                                    placeholder={`Hi {{name}},\n\nWe reviewed your profile and wanted to reach out regarding exciting openings.\n\n- **Role:** Frontend Engineer\n- **Location:** Hyderabad / Remote\n\nPlease reply if you are interested!\n\nBest regards,\nHirezium Recruitment Team`}
                                    className="text-sm leading-relaxed"
                                />
                                {insertedCtas.length > 0 && (
                                    <div className="space-y-1.5 pt-1">
                                        <p className="text-[11px] font-semibold text-slate-600">Inserted CTA Buttons ({insertedCtas.length}):</p>
                                        {insertedCtas.map(({ lineIdx, config }) => (
                                            <div key={`${lineIdx}-${config.text}`} className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg border border-slate-200 bg-[#FAF9F6] text-xs">
                                                <div className="min-w-0 truncate">
                                                    <span className="font-semibold text-[#061D29]">{config.text}</span>{' '}
                                                    <span className="text-slate-500">({config.style} • {config.align} • {config.size})</span>
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-7 text-[11px]"
                                                        onClick={() => {
                                                            setEditingCtaLineIdx(lineIdx)
                                                            setEditingCtaConfig(config)
                                                            setCtaModalOpen(true)
                                                        }}
                                                    >
                                                        Edit
                                                    </Button>
                                                    <Button type="button" size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => handleDuplicateCta(config)}>
                                                        Duplicate
                                                    </Button>
                                                    <Button type="button" size="sm" variant="ghost" className="h-7 text-[11px] text-rose-600" onClick={() => handleDeleteCta(lineIdx)}>
                                                        Delete
                                                    </Button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                <CtaButtonBuilder
                                    open={ctaModalOpen}
                                    initialConfig={editingCtaConfig}
                                    onClose={() => {
                                        setCtaModalOpen(false)
                                        setEditingCtaLineIdx(null)
                                        setEditingCtaConfig(null)
                                    }}
                                    onSave={handleSaveCta}
                                />
                            </div>

                            {unsupportedPlaceholders.length > 0 && (
                                <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                    <span>
                                        Unsupported placeholder(s) detected:{' '}
                                        <span className="font-mono font-bold">
                                            {unsupportedPlaceholders.map((p) => `{{${p}}}`).join(', ')}
                                        </span>
                                    </span>
                                </div>
                            )}

                            {/* Controlled Test Email */}
                            <div className="pt-3 border-t border-slate-100 space-y-2">
                                <Label htmlFor="test-recipient" className="text-xs font-semibold text-[#061D29]">
                                    Send Controlled Test Email (does not trigger campaign)
                                </Label>
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <Input
                                        id="test-recipient"
                                        type="email"
                                        value={testRecipient}
                                        onChange={(e) => setTestRecipient(e.target.value)}
                                        placeholder="your-test-inbox@example.com"
                                        className="text-base min-h-[44px] flex-1"
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={sendingTest}
                                        onClick={handleSendTestEmail}
                                        className="min-h-[44px] border-[#0B3048] text-[#0B3048]"
                                    >
                                        {sendingTest ? 'Sending...' : 'Send Test Email'}
                                    </Button>
                                </div>
                            </div>

                            <Button
                                type="button"
                                disabled={!canOpenConfirm || sending}
                                onClick={() => setShowConfirmDialog(true)}
                                className="w-full min-h-[48px] bg-[#0B3048] hover:bg-[#061D29] text-[#FAF9F6] font-bold"
                            >
                                {sending ? (
                                    <>
                                        <Loader2 className="w-4 h-4 mr-2 animate-spin text-[#B9F12F]" />
                                        Processing Campaign...
                                    </>
                                ) : (
                                    <>
                                        <Send className="w-4 h-4 mr-2 text-[#B9F12F]" />
                                        Review & Send to {sendableRows.length} Recipient{sendableRows.length === 1 ? '' : 's'}
                                    </>
                                )}
                            </Button>
                        </CardContent>
                    </Card>

                    {/* Live Personalized Email Preview */}
                    <Card className="lg:col-span-6 border-slate-200 bg-white">
                        <CardHeader className="pb-3 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <CardTitle className="text-lg text-[#061D29] flex items-center gap-2">
                                    <Eye className="w-5 h-5 text-[#0B3048]" />
                                    Live Personalized Preview
                                </CardTitle>
                                <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden">
                                    <button
                                        type="button"
                                        onClick={() => setPreviewMode('desktop')}
                                        className={`px-3 py-1.5 text-xs flex items-center gap-1 ${
                                            previewMode === 'desktop' ? 'bg-[#0B3048] text-white' : 'bg-white text-slate-600'
                                        }`}
                                    >
                                        <Monitor className="w-3.5 h-3.5" /> Desktop
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPreviewMode('mobile')}
                                        className={`px-3 py-1.5 text-xs flex items-center gap-1 ${
                                            previewMode === 'mobile' ? 'bg-[#0B3048] text-white' : 'bg-white text-slate-600'
                                        }`}
                                    >
                                        <Smartphone className="w-3.5 h-3.5" /> Mobile
                                    </button>
                                </div>
                            </div>

                            {sendableRows.length > 0 && (
                                <div>
                                    <Label className="text-xs text-slate-600">Preview as recipient:</Label>
                                    <select
                                        value={previewIdx}
                                        onChange={(e) => setPreviewIdx(Number(e.target.value))}
                                        className="w-full h-10 px-3 mt-1 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm"
                                    >
                                        {sendableRows.map((r, i) => (
                                            <option key={`${r.email}-${i}`} value={i}>
                                                {r.name || '(Missing name)'} — {r.email}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </CardHeader>
                        <CardContent className="bg-slate-100 p-4 rounded-b-xl">
                            <div
                                className={`mx-auto bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm transition-all ${
                                    previewMode === 'mobile' ? 'max-w-[340px]' : 'w-full'
                                }`}
                            >
                                <div className="bg-gradient-to-br from-[#061D29] to-[#0B3048] text-[#FAF9F6] px-5 py-4 border-b-[3px] border-[#B9F12F] flex items-center justify-center gap-2.5">
                                    <img
                                        src="/icon-transparent.png"
                                        alt="Hirezium Logo"
                                        width={28}
                                        height={28}
                                        className="w-7 h-7 object-contain shrink-0"
                                    />
                                    <p className="font-heading font-bold text-lg tracking-tight leading-none">Hirezium</p>
                                </div>
                                <div className="p-5 space-y-3 text-sm text-slate-800">
                                    <p className="text-xs text-slate-500">
                                        <strong>To:</strong> {sampleRow.email}
                                    </p>
                                    <p className="font-bold text-[#0B3048] text-base border-b border-slate-100 pb-2">
                                        {renderedSubject}
                                    </p>
                                    <div
                                        className="text-sm leading-relaxed break-words"
                                        dangerouslySetInnerHTML={{ __html: sanitizeEmailHtml(renderedBodyHtml) }}
                                    />
                                </div>
                                <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 text-center text-[11px] text-slate-500">
                                    © {new Date().getFullYear()} Hirezium • Unsubscribe link included for promotional campaigns
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* Confirmation Modal */}
            {showConfirmDialog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
                        <h2 className="text-lg font-bold text-[#061D29]">Confirm Bulk Email Campaign</h2>
                        <div className="text-sm text-slate-600 space-y-1.5">
                            <p>You are about to queue personalized emails for <strong>{sendableRows.length}</strong> valid recipient(s).</p>
                            <p className="text-xs">
                                Skipped: {counts.invalidEmail} invalid • {counts.duplicate} duplicate • {counts.missingName > 0 && !allowGenericGreeting ? counts.missingName : 0} missing name.
                            </p>
                            {unsupportedPlaceholders.length > 0 && (
                                <p className="text-xs text-amber-800 bg-amber-50 p-2 rounded border border-amber-200">
                                    Warning: Unsupported tags detected ({unsupportedPlaceholders.join(', ')}).
                                </p>
                            )}
                        </div>
                        <div className="flex gap-3 justify-end pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setShowConfirmDialog(false)}
                                className="min-h-[44px]"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                onClick={handleDispatchCampaign}
                                className="min-h-[44px] bg-[#0B3048] text-white font-semibold"
                            >
                                Confirm & Send
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
