'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Upload, FileText, CheckCircle, XCircle, Loader2, Eye, AlertTriangle } from 'lucide-react'

interface StageUploadProps {
    jobId: string
    currentStage: number
    totalStages: number
    onUploadComplete?: () => void
}

export default function StageUpload({ jobId, currentStage, totalStages, onUploadComplete }: StageUploadProps) {
    const [file, setFile] = useState<File | null>(null)
    const [previewing, setPreviewing] = useState(false)
    const [uploading, setUploading] = useState(false)
    const [previewData, setPreviewData] = useState<any>(null)
    const [result, setResult] = useState<any>(null)
    const [error, setError] = useState<string | null>(null)

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0]
        if (selectedFile) {
            const extension = selectedFile.name.toLowerCase().split('.').pop()
            if (extension === 'xlsx' || extension === 'xls') {
                setFile(selectedFile)
                setError(null)
                setResult(null)
                setPreviewData(null)
            } else {
                setError('Please upload a .xlsx or .xls file')
                setFile(null)
            }
        }
    }

    const handlePreview = async () => {
        if (!file) return
        setPreviewing(true)
        setError(null)
        setPreviewData(null)

        try {
            const formData = new FormData()
            formData.append('file', file)
            formData.append('currentStage', currentStage.toString())
            formData.append('preview', 'true')

            const res = await fetch(`/api/jobs/${jobId}/stages/upload`, {
                method: 'POST',

                body: formData,
            })
            const data = await res.json()
            if (res.ok) {
                setPreviewData(data)
            } else {
                setError(data.error || 'Failed to preview spreadsheet')
            }
        } catch {
            setError('Failed to preview spreadsheet. Please try again.')
        } finally {
            setPreviewing(false)
        }
    }

    const handleUpload = async (confirmMassReject = false) => {
        if (!file) return

        setUploading(true)
        setError(null)
        setResult(null)

        try {
            const formData = new FormData()
            formData.append('file', file)
            formData.append('currentStage', currentStage.toString())
            if (confirmMassReject) {
                formData.append('confirmMassReject', 'true')
            }

            const res = await fetch(`/api/jobs/${jobId}/stages/upload`, {
                method: 'POST',

                body: formData,
            })

            const data = await res.json()

            if (res.ok) {
                setResult(data.summary)
                setPreviewData(null)
                setFile(null)
                if (onUploadComplete) {
                    onUploadComplete()
                }
            } else {
                setError(data.error || 'Failed to upload file')
            }
        } catch {
            setError('Failed to upload file. Please try again.')
        } finally {
            setUploading(false)
        }
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>Upload Stage {currentStage} of {totalStages} Results</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <div>
                    <Label htmlFor="file-upload" className="block mb-2">
                        Upload Excel file with passing candidate emails
                    </Label>
                    <div className="flex flex-wrap items-center gap-3">
                        <label
                            htmlFor="file-upload"
                            className="flex items-center gap-2 px-4 py-2.5 min-h-[44px] border border-gray-300 rounded-md cursor-pointer hover:bg-gray-50 text-sm font-medium"
                        >
                            <Upload className="w-4 h-4" />
                            Choose File
                        </label>
                        <input
                            id="file-upload"
                            type="file"
                            accept=".xlsx,.xls"
                            onChange={handleFileChange}
                            className="hidden"
                        />
                        {file && (
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                                <FileText className="w-4 h-4" />
                                <span>{file.name}</span>
                            </div>
                        )}
                    </div>
                </div>

                {file && !previewData && (
                    <Button
                        type="button"
                        onClick={handlePreview}
                        disabled={previewing}
                        className="w-full min-h-[44px] bg-[#0B3048] text-white"
                    >
                        {previewing ? (
                            <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                Validating Spreadsheet...
                            </>
                        ) : (
                            <>
                                <Eye className="w-4 h-4 mr-2" />
                                Preview Affected Candidates
                            </>
                        )}
                    </Button>
                )}

                {previewData && (
                    <div className="p-4 rounded-xl border border-slate-200 bg-[#FAF9F6] space-y-3 text-sm">
                        <p className="font-bold text-[#061D29]">Stage {previewData.currentStage} Preview</p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                            <div className="p-2 bg-white rounded border">Eligible: <strong>{previewData.totalEligible}</strong></div>
                            <div className="p-2 bg-emerald-50 rounded border border-emerald-200">Progressing: <strong>{previewData.willProgress}</strong></div>
                            <div className="p-2 bg-blue-50 rounded border border-blue-200">Selecting: <strong>{previewData.willSelect}</strong></div>
                            <div className="p-2 bg-rose-50 rounded border border-rose-200">Rejecting: <strong>{previewData.willReject}</strong></div>
                        </div>

                        {previewData.massRejectionWarning && (
                            <div className="flex items-start gap-2 p-3 rounded bg-amber-50 border border-amber-300 text-amber-900 text-xs">
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>Warning: 0 candidates matched! Applying this will reject all {previewData.willReject} active candidates at this stage.</span>
                            </div>
                        )}

                        <div className="flex gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setPreviewData(null)}
                                className="flex-1 min-h-[44px]"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                disabled={uploading}
                                onClick={() => handleUpload(Boolean(previewData.massRejectionWarning))}
                                className="flex-1 min-h-[44px] bg-[#0B3048] text-white"
                            >
                                {uploading ? 'Applying...' : 'Confirm & Apply Updates'}
                            </Button>
                        </div>
                    </div>
                )}

                {error && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2">
                        <XCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                        <p className="text-sm text-red-800">{error}</p>
                    </div>
                )}

                {result && (
                    <div className="p-4 bg-green-50 border border-green-200 rounded-md space-y-2 text-sm">
                        <div className="flex items-center gap-2">
                            <CheckCircle className="w-5 h-5 text-green-600" />
                            <h4 className="font-semibold text-green-900">Stage Update Completed</h4>
                        </div>
                        <div className="text-green-800 space-y-1">
                            <p>Progressed: <strong>{result.progressed}</strong> • Selected: <strong>{result.selected || 0}</strong> • Rejected: <strong>{result.rejected}</strong></p>
                            <p>
                                Notifications Queued: <strong>{result.notificationsQueued ?? 0}</strong> • Accepted by SMTP: <strong>{result.notificationsAccepted ?? 0}</strong> • Failed: <strong>{result.notificationsFailed ?? 0}</strong>
                            </p>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    )
}
