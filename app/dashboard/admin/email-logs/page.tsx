'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
    Mail,
    CheckCircle2,
    AlertCircle,
    RefreshCw,
    Send,
    ArrowLeft,
    Activity,
} from 'lucide-react'
import { useToast } from '@/components/shared/ToastProvider'

export default function AdminEmailLogsPage() {
    const { showToast } = useToast()
    const [health, setHealth] = useState<any>(null)
    const [testRecipient, setTestRecipient] = useState('')
    const [sendingTest, setSendingTest] = useState(false)

    const [logs, setLogs] = useState<any[]>([])
    const [stats, setStats] = useState<Record<string, number>>({})
    const [campaigns, setCampaigns] = useState<any[]>([])
    const [statusFilter, setStatusFilter] = useState('ALL')
    const [eventFilter, setEventFilter] = useState('ALL')
    const [recipientFilter, setRecipientFilter] = useState('')
    const [loading, setLoading] = useState(true)
    const [logsError, setLogsError] = useState<string | null>(null)
    const [retryingId, setRetryingId] = useState<string | null>(null)

    useEffect(() => {
        fetchHealth()
        fetchLogs()
    }, [statusFilter, eventFilter])

    const fetchHealth = async () => {
        try {
            const res = await fetch('/api/admin/email-health', {

            })
            if (res.ok) {
                setHealth(await res.json())
            }
        } catch (err) {
            console.error('Health check failed:', err)
        }
    }

    const fetchLogs = async () => {
        setLoading(true)
        setLogsError(null)
        try {
            const params = new URLSearchParams()
            if (statusFilter !== 'ALL') params.set('status', statusFilter)
            if (eventFilter !== 'ALL') params.set('eventType', eventFilter)
            if (recipientFilter.trim()) params.set('recipient', recipientFilter.trim())

            const res = await fetch(`/api/admin/email-logs?${params.toString()}`, {

            })
            if (res.ok) {
                const data = await res.json()
                setLogs(data.logs || [])
                setStats(data.stats || {})
                setCampaigns(data.campaigns || [])
            } else {
                const errData = await res.json().catch(() => ({}))
                setLogsError(errData.error || 'Failed to load email logs and campaign attribution.')
            }
        } catch (err) {
            console.error('Failed to fetch email logs:', err)
            setLogsError('Network error while loading email logs and campaign attribution.')
        } finally {
            setLoading(false)
        }
    }

    const handleSendTestEmail = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!testRecipient.trim()) return
        setSendingTest(true)
        try {
            const res = await fetch('/api/admin/email-health', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ to: testRecipient.trim() }),
            })
            const data = await res.json()
            if (data.success) {
                showToast(`Test email accepted by SMTP (${data.providerMessageId || 'queued'})`, 'success')
            } else {
                showToast(`Test email failed: ${data.error || 'SMTP error'}`, 'error')
            }
            fetchLogs()
        } catch {
            showToast('Failed to send test email', 'error')
        } finally {
            setSendingTest(false)
        }
    }

    const handleRetry = async (payload: { notificationId?: string; bulkCampaignId?: string; retryDue?: boolean }) => {
        const key = payload.notificationId || payload.bulkCampaignId || 'due'
        setRetryingId(key)
        try {
            const res = await fetch('/api/admin/email-logs', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
            })
            const data = await res.json()
            if (res.ok) {
                showToast('Retry processed', 'success')
                fetchLogs()
            } else {
                showToast(data.error || 'Retry failed', 'error')
            }
        } catch {
            showToast('Retry request failed', 'error')
        } finally {
            setRetryingId(null)
        }
    }

    return (
        <div className="min-h-screen bg-[#FAF9F6] py-6 sm:py-8">
            <div className="container mx-auto px-4 max-w-7xl space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <Link
                            href="/dashboard/admin"
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0B3048] hover:underline mb-1"
                        >
                            <ArrowLeft className="w-4 h-4" /> Back to Admin Dashboard
                        </Link>
                        <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[#061D29]">
                            Email Delivery & Health Dashboard
                        </h1>
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                            <a
                                href="#campaigns"
                                className="text-xs font-semibold px-3 py-1.5 rounded-full bg-[#061D29] text-[#B9F12F] hover:opacity-90 transition-opacity"
                            >
                                Campaign Attribution
                            </a>
                            <a
                                href="#outbox"
                                className="text-xs font-semibold px-3 py-1.5 rounded-full bg-white border border-slate-200 text-[#0B3048] hover:bg-slate-50 transition-colors"
                            >
                                Outbox Logs
                            </a>
                        </div>
                    </div>
                    <Button
                        type="button"
                        onClick={() => handleRetry({ retryDue: true })}
                        disabled={retryingId === 'due'}
                        className="min-h-[44px] bg-[#0B3048] text-white"
                    >
                        <RefreshCw className={`w-4 h-4 mr-2 ${retryingId === 'due' ? 'animate-spin' : ''}`} />
                        Retry Due Notifications
                    </Button>
                </div>

                {/* SMTP Health & Controlled Test Email */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card className="border-slate-200">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-lg flex items-center gap-2 text-[#061D29]">
                                <Activity className="w-5 h-5 text-[#0B3048]" />
                                SMTP Configuration Health
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3 text-sm">
                            {health ? (
                                <>
                                    <div className="flex items-center gap-2">
                                        {health.ok ? (
                                            <Badge className="bg-emerald-100 text-emerald-900 border-emerald-300">
                                                <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> SMTP Connected
                                            </Badge>
                                        ) : (
                                            <Badge className="bg-rose-100 text-rose-900 border-rose-300">
                                                <AlertCircle className="w-3.5 h-3.5 mr-1" /> SMTP Issue
                                            </Badge>
                                        )}
                                        <span className="text-slate-600">
                                            {health.config?.host || 'Host not set'}:{health.config?.port} (secure: {String(health.config?.secure)})
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-600">
                                        From: <span className="font-mono">{health.config?.from}</span> • App URL:{' '}
                                        <span className="font-mono">{health.config?.appUrl}</span>
                                    </p>
                                    {health.error && (
                                        <p className="text-xs text-rose-700 bg-rose-50 p-2 rounded border border-rose-200">
                                            {health.error}
                                        </p>
                                    )}
                                    {Array.isArray(health.config?.warnings) && health.config.warnings.length > 0 && (
                                        <ul className="text-xs text-amber-800 bg-amber-50 p-2.5 rounded border border-amber-200 list-disc pl-4 space-y-1">
                                            {health.config.warnings.map((w: string, i: number) => (
                                                <li key={i}>{w}</li>
                                            ))}
                                        </ul>
                                    )}
                                </>
                            ) : (
                                <p className="text-slate-500">Checking SMTP status...</p>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="border-slate-200">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-lg flex items-center gap-2 text-[#061D29]">
                                <Mail className="w-5 h-5 text-[#0B3048]" />
                                Send Controlled Test Email
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleSendTestEmail} className="flex flex-col sm:flex-row gap-2.5">
                                <Input
                                    type="email"
                                    required
                                    value={testRecipient}
                                    onChange={(e) => setTestRecipient(e.target.value)}
                                    placeholder="test-inbox@example.com"
                                    className="text-base min-h-[44px] flex-1"
                                />
                                <Button
                                    type="submit"
                                    disabled={sendingTest}
                                    className="min-h-[44px] bg-[#B9F12F] hover:bg-[#a6dc24] text-[#061D29] font-bold"
                                >
                                    <Send className="w-4 h-4 mr-1.5" />
                                    {sendingTest ? 'Sending...' : 'Send Test'}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                </div>

                {/* Delivery Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {['QUEUED', 'ACCEPTED', 'DELIVERED', 'FAILED', 'BOUNCED', 'SKIPPED'].map((st) => (
                        <Card key={st} className="border-slate-200">
                            <CardContent className="p-4">
                                <p className="text-xs font-semibold text-slate-500">{st}</p>
                                <p className="text-2xl font-bold text-[#061D29] mt-1">{stats[st] || 0}</p>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                {/* Campaign Attribution & Performance */}
                {(() => {
                    const campaignTotals = campaigns.reduce(
                        (acc, c) => {
                            const a = c.analytics || {}
                            acc.sent += Number(c.sentCount || 0)
                            acc.uniqueOpens += Number(a.uniqueOpens || 0)
                            acc.uniqueClicks += Number(a.uniqueClicks || 0)
                            acc.applyClicks += Number(a.applyClicks || 0)
                            acc.applications += Number(a.attributedApplications ?? a.applications ?? 0)
                            return acc
                        },
                        { sent: 0, uniqueOpens: 0, uniqueClicks: 0, applyClicks: 0, applications: 0 }
                    )
                    const overallConvRate =
                        campaignTotals.sent > 0
                            ? ((campaignTotals.applications / campaignTotals.sent) * 100).toFixed(2)
                            : '0.00'

                    return (
                        <section id="campaigns" className="scroll-mt-20 space-y-4">
                            <div className="flex flex-wrap items-end justify-between gap-2">
                                <div>
                                    <h2 className="text-xl font-heading font-bold text-[#061D29]">
                                        Campaign Attribution & Performance
                                    </h2>
                                    <p className="text-xs text-slate-600 mt-0.5">
                                        Persisted tracking metrics per bulk campaign. Conversion rate uses{' '}
                                        <span className="font-semibold">SMTP Accepted</span> as denominator (confirmed inbox delivery requires provider webhooks).
                                    </p>
                                </div>
                                <Link href="/dashboard/admin/candidate-intelligence">
                                    <Button variant="outline" size="sm" className="text-xs border-[#0B3048]/20 text-[#0B3048]">
                                        Candidate Intelligence Hub
                                    </Button>
                                </Link>
                            </div>

                            {logsError && (
                                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    <span>{logsError}</span>
                                </div>
                            )}

                            {/* Summary Cards */}
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                                <Card className="border-[#E6E2D6] bg-white">
                                    <CardContent className="p-4">
                                        <p className="text-xs font-semibold text-slate-500">Campaigns</p>
                                        <p className="text-2xl font-bold font-mono text-[#061D29] mt-1">{campaigns.length}</p>
                                    </CardContent>
                                </Card>
                                <Card className="border-[#E6E2D6] bg-white">
                                    <CardContent className="p-4">
                                        <p className="text-xs font-semibold text-slate-500">SMTP Accepted</p>
                                        <p className="text-2xl font-bold font-mono text-[#061D29] mt-1">{campaignTotals.sent}</p>
                                    </CardContent>
                                </Card>
                                <Card className="border-[#E6E2D6] bg-white">
                                    <CardContent className="p-4">
                                        <p className="text-xs font-semibold text-slate-500">Unique Opens</p>
                                        <p className="text-2xl font-bold font-mono text-[#061D29] mt-1">{campaignTotals.uniqueOpens}</p>
                                    </CardContent>
                                </Card>
                                <Card className="border-[#E6E2D6] bg-white">
                                    <CardContent className="p-4">
                                        <p className="text-xs font-semibold text-slate-500">Unique Clicks</p>
                                        <p className="text-2xl font-bold font-mono text-[#061D29] mt-1">{campaignTotals.uniqueClicks}</p>
                                    </CardContent>
                                </Card>
                                <Card className="border-[#E6E2D6] bg-white">
                                    <CardContent className="p-4">
                                        <p className="text-xs font-semibold text-slate-500">Apply Clicks</p>
                                        <p className="text-2xl font-bold font-mono text-[#061D29] mt-1">{campaignTotals.applyClicks}</p>
                                    </CardContent>
                                </Card>
                                <Card className="border-[#0B3048] bg-[#061D29] text-white">
                                    <CardContent className="p-4">
                                        <p className="text-xs font-semibold text-[#B9F12F]">Applications ({overallConvRate}%)</p>
                                        <p className="text-2xl font-bold font-mono text-white mt-1">{campaignTotals.applications}</p>
                                    </CardContent>
                                </Card>
                            </div>

                            {/* Campaign Performance Table */}
                            <Card className="border-slate-200">
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-lg text-[#061D29]">Recent Bulk Campaigns</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    {loading ? (
                                        <p className="py-8 text-center text-sm text-slate-500">Loading campaign performance...</p>
                                    ) : campaigns.length === 0 ? (
                                        <div className="py-10 text-center space-y-2">
                                            <p className="text-sm font-semibold text-[#061D29]">No sent bulk campaigns yet</p>
                                            <p className="text-xs text-slate-500">
                                                Launch a campaign from the Bulk Email Composer or Job Matching Intelligence to track opens, clicks, and conversions here.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-sm text-left border-collapse min-w-[960px]">
                                                <thead>
                                                    <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
                                                        <th className="py-3 pr-4">Campaign / Job</th>
                                                        <th className="py-3 pr-3">Status</th>
                                                        <th className="py-3 pr-3 text-right">Recipients</th>
                                                        <th className="py-3 pr-3 text-right">SMTP Accepted</th>
                                                        <th className="py-3 pr-3 text-right">Failed / Skipped</th>
                                                        <th className="py-3 pr-3 text-right">Opens (Uniq / Tot)</th>
                                                        <th className="py-3 pr-3 text-right">Clicks (Uniq / Tot)</th>
                                                        <th className="py-3 pr-3 text-right">Apply Clicks</th>
                                                        <th className="py-3 pr-3 text-right">Applications</th>
                                                        <th className="py-3 pr-3 text-right">Conv. Rate</th>
                                                        <th className="py-3 text-right">Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {campaigns.map((c) => {
                                                        const a = c.analytics || {}
                                                        const createdLabel = c.createdAt
                                                            ? new Date(c.createdAt).toLocaleDateString('en-IN', {
                                                                  day: '2-digit',
                                                                  month: 'short',
                                                                  year: 'numeric',
                                                              })
                                                            : '—'
                                                        return (
                                                            <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                                                                <td className="py-3 pr-4 max-w-[260px]">
                                                                    <p className="font-semibold text-[#061D29] truncate" title={c.subject}>
                                                                        {c.subject}
                                                                    </p>
                                                                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                                                                        {c.jobTitle ? `Job: ${c.jobTitle} • ` : ''}
                                                                        {createdLabel}
                                                                    </p>
                                                                    {Array.isArray(a.ctaBreakdown) && a.ctaBreakdown.length > 0 && (
                                                                        <div className="flex flex-wrap gap-1 mt-1.5">
                                                                            {a.ctaBreakdown.map((cta: any) => (
                                                                                <span
                                                                                    key={cta.ctaId}
                                                                                    className="text-[10px] px-1.5 py-0.5 rounded bg-[#0B3048]/10 text-[#0B3048] font-mono"
                                                                                >
                                                                                    {cta.ctaLabel}: {cta.uniqueClicks}/{cta.totalClicks} ({cta.ctr}%)
                                                                                </span>
                                                                            ))}
                                                                        </div>
                                                                    )}
                                                                </td>
                                                                <td className="py-3 pr-3">
                                                                    <Badge variant="outline" className="text-[11px]">
                                                                        {c.status}
                                                                    </Badge>
                                                                </td>
                                                                <td className="py-3 pr-3 text-right font-mono text-slate-700">
                                                                    {c.totalRecipients ?? 0}
                                                                </td>
                                                                <td className="py-3 pr-3 text-right font-mono font-semibold text-emerald-800">
                                                                    {c.sentCount ?? 0}
                                                                </td>
                                                                <td className="py-3 pr-3 text-right font-mono text-xs text-slate-600">
                                                                    <span className={c.failedCount > 0 ? 'text-rose-700 font-semibold' : ''}>
                                                                        {c.failedCount ?? 0}
                                                                    </span>{' '}
                                                                    / {c.skippedCount ?? 0}
                                                                </td>
                                                                <td className="py-3 pr-3 text-right font-mono text-slate-700">
                                                                    {a.uniqueOpens ?? 0}{' '}
                                                                    <span className="text-xs text-slate-400">/ {a.totalOpens ?? a.opens ?? 0}</span>
                                                                </td>
                                                                <td className="py-3 pr-3 text-right font-mono text-slate-700">
                                                                    {a.uniqueClicks ?? 0}{' '}
                                                                    <span className="text-xs text-slate-400">/ {a.totalClicks ?? a.clicks ?? 0}</span>
                                                                </td>
                                                                <td className="py-3 pr-3 text-right font-mono text-slate-700">
                                                                    {a.uniqueApplyClicks ?? 0}{' '}
                                                                    <span className="text-xs text-slate-400">/ {a.applyClicks ?? 0}</span>
                                                                </td>
                                                                <td className="py-3 pr-3 text-right font-mono font-bold text-[#061D29]">
                                                                    {a.attributedApplications ?? a.applications ?? 0}
                                                                </td>
                                                                <td className="py-3 pr-3 text-right font-mono text-xs font-semibold text-[#0B3048]">
                                                                    {Number(a.conversionRate ?? 0).toFixed(2)}%
                                                                </td>
                                                                <td className="py-3 text-right">
                                                                    {c.failedCount > 0 ? (
                                                                        <Button
                                                                            type="button"
                                                                            size="sm"
                                                                            variant="outline"
                                                                            disabled={retryingId === c.id}
                                                                            onClick={() => handleRetry({ bulkCampaignId: c.id })}
                                                                        >
                                                                            Retry Failed
                                                                        </Button>
                                                                    ) : (
                                                                        <span className="text-xs text-slate-400">—</span>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        )
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </section>
                    )
                })()}

                {/* Filters & Logs */}
                <Card id="outbox" className="scroll-mt-20 border-slate-200">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-lg text-[#061D29]">Notification Outbox Logs</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="h-11 px-3 rounded-lg border border-slate-200 text-sm bg-white"
                            >
                                <option value="ALL">All Statuses</option>
                                <option value="QUEUED">QUEUED</option>
                                <option value="ACCEPTED">ACCEPTED</option>
                                <option value="DELIVERED">DELIVERED</option>
                                <option value="FAILED">FAILED</option>
                                <option value="BOUNCED">BOUNCED</option>
                                <option value="SKIPPED">SKIPPED</option>
                            </select>
                            <select
                                value={eventFilter}
                                onChange={(e) => setEventFilter(e.target.value)}
                                className="h-11 px-3 rounded-lg border border-slate-200 text-sm bg-white"
                            >
                                <option value="ALL">All Event Types</option>
                                <option value="PASSWORD_RESET">PASSWORD_RESET</option>
                                <option value="RECRUITER_INVITE">RECRUITER_INVITE</option>
                                <option value="APPLICATION_RECEIVED">APPLICATION_RECEIVED</option>
                                <option value="APPLICATION_STATUS_UPDATE">APPLICATION_STATUS_UPDATE</option>
                                <option value="INTERVIEW_SCHEDULED">INTERVIEW_SCHEDULED</option>
                                <option value="CLIENT_ENQUIRY_CONFIRMATION">CLIENT_ENQUIRY_CONFIRMATION</option>
                                <option value="CONTACT_ENQUIRY_ACK">CONTACT_ENQUIRY_ACK</option>
                                <option value="BULK_EMAIL">BULK_EMAIL</option>
                            </select>
                            <Input
                                value={recipientFilter}
                                onChange={(e) => setRecipientFilter(e.target.value)}
                                placeholder="Filter by recipient..."
                                className="min-h-[44px]"
                            />
                            <Button type="button" variant="outline" onClick={fetchLogs} className="min-h-[44px]">
                                Apply Filters
                            </Button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-sm text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                                        <th className="py-3 pr-4">Event</th>
                                        <th className="py-3 pr-4">Recipient</th>
                                        <th className="py-3 pr-4">Status</th>
                                        <th className="py-3 pr-4">Attempts</th>
                                        <th className="py-3 pr-4">Error / Message ID</th>
                                        <th className="py-3">Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {loading ? (
                                        <tr>
                                            <td colSpan={6} className="py-8 text-center text-slate-500">
                                                Loading logs...
                                            </td>
                                        </tr>
                                    ) : logs.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="py-8 text-center text-slate-500">
                                                No email logs found.
                                            </td>
                                        </tr>
                                    ) : (
                                        logs.map((log) => (
                                            <tr key={log.id} className="border-b border-slate-100">
                                                <td className="py-3 pr-4 font-medium text-[#061D29]">
                                                    <div>{log.eventType}</div>
                                                    <div className="text-xs text-slate-500 truncate max-w-[200px]">{log.subject}</div>
                                                </td>
                                                <td className="py-3 pr-4 text-slate-700">{log.recipient}</td>
                                                <td className="py-3 pr-4">
                                                    <Badge variant="outline">{log.status}</Badge>
                                                </td>
                                                <td className="py-3 pr-4 text-slate-600">
                                                    {log.attemptCount}/{log.maxAttempts}
                                                </td>
                                                <td className="py-3 pr-4 text-xs text-slate-600 max-w-[260px] truncate">
                                                    {log.lastError || log.providerMessageId || '—'}
                                                </td>
                                                <td className="py-3">
                                                    {log.status === 'FAILED' && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            disabled={retryingId === log.id}
                                                            onClick={() => handleRetry({ notificationId: log.id })}
                                                        >
                                                            Retry
                                                        </Button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}
