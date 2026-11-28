'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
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
import {
    Upload,
    FileSpreadsheet,
    Send,
    ArrowLeft,
    CheckCircle2,
    AlertCircle,
    X,
    Mail,
    Users,
    Loader2,
    Sparkles
} from 'lucide-react'
import * as XLSX from 'xlsx'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'

interface CandidateRow {
    name: string
    email: string
    [key: string]: any
}

export default function AdminBulkEmailPage() {
    const router = useRouter()
    const fileInputRef = useRef<HTMLInputElement>(null)

    // State
    const [file, setFile] = useState<File | null>(null)
    const [candidates, setCandidates] = useState<CandidateRow[]>([])
    const [parsing, setParsing] = useState(false)
    const [sending, setSending] = useState(false)
    const [subject, setSubject] = useState('')
    const [body, setBody] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [successStats, setSuccessStats] = useState<{
        sent: number
        failed: number
    } | null>(null)

    // Handlers
    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0]
        if (!selectedFile) return

        setFile(selectedFile)
        setParsing(true)
        setError(null)
        setSuccessStats(null)

        try {
            const data = await selectedFile.arrayBuffer()
            const workbook = XLSX.read(data)
            const worksheet = workbook.Sheets[workbook.SheetNames[0]]
            const jsonData = XLSX.utils.sheet_to_json(worksheet) as any[]

            // Normalize keys to lowercase for standard columns
            const parsedCandidates: CandidateRow[] = jsonData
                .map((row) => {
                    const keys = Object.keys(row)
                    const nameKey = keys.find((k) =>
                        /name|candidate|applicant/i.test(k)
                    )
                    const emailKey = keys.find((k) => /email|mail/i.test(k))

                    return {
                        ...row,
                        name: nameKey ? String(row[nameKey]).trim() : 'Candidate',
                        email: emailKey ? String(row[emailKey]).trim() : '',
                    }
                })
                .filter((c) => c.email && c.email.includes('@'))

            if (parsedCandidates.length === 0) {
                setError('No valid candidates with email addresses found in the uploaded file.')
            } else {
                setCandidates(parsedCandidates)
            }
        } catch (err: any) {
            console.error('File parsing error:', err)
            setError('Failed to parse Excel file. Please ensure it is a valid .xlsx or .xls document.')
        } finally {
            setParsing(false)
        }
    }

    const removeCandidate = (index: number) => {
        setCandidates((prev) => prev.filter((_, i) => i !== index))
    }

    const handleClearFile = () => {
        setFile(null)
        setCandidates([])
        setError(null)
        setSuccessStats(null)
        if (fileInputRef.current) fileInputRef.current.value = ''
    }

    const handleSendEmails = async () => {
        if (!subject.trim() || !body.trim()) {
            setError('Please provide both an email Subject line and Message Body.')
            return
        }

        if (candidates.length === 0) {
            setError('No candidates available to send emails to.')
            return
        }

        setSending(true)
        setError(null)
        setSuccessStats(null)

        try {
            const token = localStorage.getItem('token')
            const res = await fetch('/api/email/bulk', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    candidates,
                    subject,
                    body,
                }),
            })

            const result = await res.json()

            if (!res.ok) {
                throw new Error(result.error || 'Failed to dispatch emails.')
            }

            setSuccessStats({
                sent: result.sentCount,
                failed: result.failedCount,
            })
        } catch (err: any) {
            console.error('Email dispatch error:', err)
            setError(err.message || 'An error occurred while sending emails.')
        } finally {
            setSending(false)
        }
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
                            <Mail className="w-4 h-4 text-[#B9F12F]" />
                            Bulk Email Candidates
                        </span>
                    </div>

                    <Link href="/dashboard/admin/campaigns">
                        <Button size="sm" variant="outline" className="bg-white/10 hover:bg-white/15 text-[#F2F0E9] border-white/20 text-xs font-semibold">
                            <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5 text-[#B9F12F]" />
                            Campaign Hub
                        </Button>
                    </Link>
                </div>
            </nav>

            <div className="container mx-auto px-4 py-8 max-w-5xl animate-fade-up">
                {/* Header */}
                <div className="mb-6 space-y-1">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#B9F12F]/20 text-[#0B3048] text-xs font-bold font-mono uppercase tracking-wider mb-2">
                        <Sparkles className="w-3.5 h-3.5" /> Outbound Communication
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-heading font-extrabold text-[#0B3048]">
                        Email Candidates via Excel Upload
                    </h1>
                    <p className="text-xs sm:text-sm text-[#4A463B]">
                        Upload candidate spreadsheets, customize personalized messaging with dynamic tags, and dispatch bulk emails directly.
                    </p>
                </div>

                {/* Notifications */}
                {error && (
                    <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3">
                        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                        <p className="text-xs font-medium text-rose-800 leading-relaxed">{error}</p>
                    </div>
                )}

                {successStats && (
                    <div className="mb-6 p-4 rounded-xl bg-[#B9F12F]/15 border border-[#B9F12F]/40 flex items-start gap-3">
                        <CheckCircle2 className="w-5 h-5 text-[#0B3048] shrink-0 mt-0.5" />
                        <div>
                            <h4 className="font-bold text-xs uppercase tracking-wider text-[#0B3048]">Emails Dispatched Successfully!</h4>
                            <p className="text-xs text-[#0B3048] mt-1">
                                Successfully sent <strong>{successStats.sent}</strong> emails.
                                {successStats.failed > 0 && ` (${successStats.failed} failed delivery)`}
                            </p>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Left Column: File Upload & Candidate List */}
                    <div className="lg:col-span-5 space-y-6">
                        <Card className="bg-white border-[#E6E2D6] shadow-xs rounded-xl overflow-hidden">
                            <CardHeader className="bg-[#FAF9F6] border-b border-[#E6E2D6] p-5">
                                <CardTitle className="text-base font-bold text-[#0B3048] flex items-center gap-2">
                                    <FileSpreadsheet className="w-4 h-4 text-[#0B3048]" />
                                    1. Upload Candidate List
                                </CardTitle>
                                <CardDescription className="text-xs text-[#8C877A]">
                                    Supports Excel (.xlsx, .xls) with name and email columns
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="p-5 space-y-4">
                                {!file ? (
                                    <div
                                        onClick={() => fileInputRef.current?.click()}
                                        className="border-2 border-dashed border-[#E6E2D6] hover:border-[#0B3048] bg-[#FAF9F6] rounded-xl p-8 text-center cursor-pointer transition-colors"
                                    >
                                        <Upload className="w-8 h-8 text-[#0B3048] mx-auto mb-2 opacity-70" />
                                        <p className="text-xs font-semibold text-[#0B3048]">Click to select spreadsheet</p>
                                        <p className="text-[11px] text-[#8C877A] mt-1">.xlsx or .xls</p>
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept=".xlsx, .xls"
                                            className="hidden"
                                            onChange={handleFileChange}
                                        />
                                    </div>
                                ) : (
                                    <div className="flex items-center justify-between p-3.5 rounded-lg border border-[#E6E2D6] bg-[#FAF9F6]">
                                        <div className="flex items-center gap-2.5 overflow-hidden">
                                            <FileSpreadsheet className="w-5 h-5 text-[#0B3048] shrink-0" />
                                            <div className="truncate">
                                                <p className="text-xs font-bold text-[#0B3048] truncate">{file.name}</p>
                                                <p className="text-[10px] text-[#8C877A]">{(file.size / 1024).toFixed(1)} KB</p>
                                            </div>
                                        </div>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={handleClearFile}
                                            className="h-7 w-7 p-0 text-[#8C877A] hover:text-rose-600"
                                        >
                                            <X className="w-4 h-4" />
                                        </Button>
                                    </div>
                                )}

                                {parsing && (
                                    <div className="flex items-center justify-center gap-2 py-4 text-xs text-[#4A463B]">
                                        <Loader2 className="w-4 h-4 animate-spin text-[#0B3048]" />
                                        Parsing recipient list...
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Candidates Table Preview */}
                        {candidates.length > 0 && (
                            <Card className="bg-white border-[#E6E2D6] shadow-xs rounded-xl overflow-hidden">
                                <CardHeader className="bg-[#FAF9F6] border-b border-[#E6E2D6] p-4 flex flex-row items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Users className="w-4 h-4 text-[#0B3048]" />
                                        <span className="text-xs font-bold text-[#0B3048]">Recipients Found</span>
                                    </div>
                                    <Badge className="bg-[#B9F12F] text-[#0B3048] font-bold text-[10px]">
                                        {candidates.length} Candidates
                                    </Badge>
                                </CardHeader>
                                <CardContent className="p-0 max-h-80 overflow-y-auto">
                                    <Table>
                                        <TableHeader className="bg-[#FAF9F6]">
                                            <TableRow>
                                                <TableHead className="text-[11px] font-semibold text-[#0B3048]">Name</TableHead>
                                                <TableHead className="text-[11px] font-semibold text-[#0B3048]">Email</TableHead>
                                                <TableHead className="w-8"></TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {candidates.map((cand, idx) => (
                                                <TableRow key={idx} className="text-xs">
                                                    <TableCell className="font-medium text-[#0B3048] py-2">{cand.name}</TableCell>
                                                    <TableCell className="text-[#4A463B] py-2">{cand.email}</TableCell>
                                                    <TableCell className="py-2 text-right">
                                                        <button
                                                            onClick={() => removeCandidate(idx)}
                                                            className="text-gray-400 hover:text-rose-600 transition-colors"
                                                        >
                                                            <X className="w-3.5 h-3.5" />
                                                        </button>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        )}
                    </div>

                    {/* Right Column: Compose Message */}
                    <div className="lg:col-span-7">
                        <Card className="bg-white border-[#E6E2D6] shadow-xs rounded-xl overflow-hidden">
                            <CardHeader className="bg-[#FAF9F6] border-b border-[#E6E2D6] p-5">
                                <CardTitle className="text-base font-bold text-[#0B3048] flex items-center gap-2">
                                    <Mail className="w-4 h-4 text-[#0B3048]" />
                                    2. Compose Email Campaign
                                </CardTitle>
                                <CardDescription className="text-xs text-[#8C877A]">
                                    Use <code className="text-[#0B3048] font-bold font-mono">{"{{name}}"}</code> to insert candidate names dynamically
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="p-5 space-y-4">
                                <div className="space-y-1.5">
                                    <Label htmlFor="subject" className="text-xs font-semibold text-[#0B3048]">
                                        Email Subject Line
                                    </Label>
                                    <Input
                                        id="subject"
                                        placeholder="e.g. Exciting Career Opportunity at Hirezium Client"
                                        value={subject}
                                        onChange={(e) => setSubject(e.target.value)}
                                        className="text-xs border-[#E6E2D6] text-[#0B3048] focus:ring-[#0B3048]"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="body" className="text-xs font-semibold text-[#0B3048]">
                                            Message Body
                                        </Label>
                                        <span className="text-[11px] text-[#8C877A]">Markdown/Plain text</span>
                                    </div>
                                    <Textarea
                                        id="body"
                                        rows={10}
                                        placeholder={`Hi {{name}},

We reviewed your profile and wanted to reach out regarding exciting new openings that match your skills.

Please let us know your availability for a brief introductory call.

Best regards,
Hirezium Recruitment Team`}
                                        value={body}
                                        onChange={(e) => setBody(e.target.value)}
                                        className="text-xs border-[#E6E2D6] text-[#0B3048] font-sans leading-relaxed focus:ring-[#0B3048]"
                                    />
                                </div>

                                <div className="pt-2">
                                    <Button
                                        onClick={handleSendEmails}
                                        disabled={sending || candidates.length === 0 || !subject.trim() || !body.trim()}
                                        className="w-full bg-[#0B3048] hover:bg-[#061A27] text-[#F2F0E9] font-bold text-sm h-11 shadow-xs transition-all hover:-translate-y-0.5"
                                    >
                                        {sending ? (
                                            <>
                                                <Loader2 className="w-4 h-4 mr-2 animate-spin text-[#B9F12F]" />
                                                Sending to {candidates.length} Recipients...
                                            </>
                                        ) : (
                                            <>
                                                <Send className="w-4 h-4 mr-2 text-[#B9F12F]" />
                                                Send Campaign to {candidates.length} Candidate{candidates.length === 1 ? '' : 's'}
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </div>
    )
}
