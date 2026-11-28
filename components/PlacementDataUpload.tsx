'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Upload, FileSpreadsheet, AlertCircle, CheckCircle2, Download, Loader2 } from 'lucide-react'

export default function PlacementDataUpload() {
    const [file, setFile] = useState<File | null>(null)
    const [uploading, setUploading] = useState(false)
    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null)
    const [clearExisting, setClearExisting] = useState(true)

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0]
        if (selectedFile) {
            setFile(selectedFile)
            setMessage(null)
        }
    }

    const handleUpload = async () => {
        if (!file) {
            setMessage({ type: 'error', text: 'Please select an Excel or CSV file first.' })
            return
        }

        setUploading(true)
        setMessage(null)

        try {
            const formData = new FormData()
            formData.append('file', file)
            formData.append('clearExisting', clearExisting.toString())

            const token = localStorage.getItem('token')
            const response = await fetch('/api/analytics/placements/upload', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: formData
            })

            const data = await response.json()

            if (response.ok) {
                setMessage({
                    type: 'success',
                    text: `Successfully uploaded ${data.stats.totalRecords} records across ${data.stats.years.length} years and ${data.stats.companies} companies! The home page placement analytics have been updated.`
                })
                setFile(null)
                const fileInput = document.getElementById('file-upload') as HTMLInputElement
                if (fileInput) fileInput.value = ''
            } else {
                setMessage({ type: 'error', text: data.error || 'Upload failed' })
            }
        } catch (error) {
            setMessage({ type: 'error', text: 'Failed to upload file. Please try again.' })
        } finally {
            setUploading(false)
        }
    }

    const downloadTemplate = () => {
        const csvContent = `Year,Company Name,Placed Count
2023,Google,85
2023,Microsoft,72
2023,Amazon,68
2024,Google,112
2024,Microsoft,98
2024,Amazon,89`

        const blob = new Blob([csvContent], { type: 'text/csv' })
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = 'placement_data_template.csv'
        a.click()
        window.URL.revokeObjectURL(url)
    }

    return (
        <Card className="bg-white border-[#E6E2D6] shadow-xs rounded-xl overflow-hidden">
            <CardHeader className="bg-[#FAF9F6] border-b border-[#E6E2D6] p-6">
                <CardTitle className="text-xl font-heading font-bold text-[#0B3048] flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#0B3048] text-[#B9F12F] flex items-center justify-center">
                        <FileSpreadsheet className="w-4 h-4" />
                    </div>
                    Upload Placement Data
                </CardTitle>
                <p className="text-xs text-[#8C877A] mt-1">
                    Upload official placement figures to display verified company placement charts on the home page showcase.
                </p>
            </CardHeader>
            <CardContent className="space-y-6 p-6">
                {/* Instructions */}
                <div className="bg-[#FAF9F6] border border-[#E6E2D6] rounded-xl p-5">
                    <h4 className="font-semibold text-xs text-[#0B3048] uppercase tracking-wider mb-2">
                        File Format Requirements:
                    </h4>
                    <ul className="text-xs text-[#4A463B] space-y-1.5 list-disc list-inside">
                        <li>Excel file (<code className="text-[#0B3048] font-mono font-semibold">.xlsx</code> or <code className="text-[#0B3048] font-mono font-semibold">.xls</code>) or CSV</li>
                        <li>Required column headers: <strong>Year</strong>, <strong>Company Name</strong>, <strong>Placed Count</strong></li>
                        <li>One row per company per year</li>
                    </ul>
                    <Button
                        variant="link"
                        onClick={downloadTemplate}
                        className="mt-3 p-0 h-auto text-xs font-semibold text-[#0B3048] hover:text-[#061A27] flex items-center gap-1.5"
                    >
                        <Download className="w-3.5 h-3.5 text-[#0B3048]" />
                        Download Sample Template (.csv)
                    </Button>
                </div>

                {/* File Upload */}
                <div className="space-y-2">
                    <Label htmlFor="file-upload" className="text-xs font-semibold text-[#0B3048]">
                        Select Spreadsheet File
                    </Label>
                    <Input
                        id="file-upload"
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        onChange={handleFileChange}
                        disabled={uploading}
                        className="border-[#E6E2D6] text-xs file:bg-[#0B3048] file:text-white file:border-0 file:rounded-md file:text-xs file:font-medium file:mr-3 cursor-pointer"
                    />
                    {file && (
                        <p className="text-xs text-[#4A463B]">
                            Selected: <strong className="text-[#0B3048]">{file.name}</strong> ({(file.size / 1024).toFixed(1)} KB)
                        </p>
                    )}
                </div>

                {/* Clear Existing Option */}
                <div className="flex items-center gap-2.5 pt-1">
                    <input
                        type="checkbox"
                        id="clear-existing"
                        checked={clearExisting}
                        onChange={(e) => setClearExisting(e.target.checked)}
                        className="w-4 h-4 text-[#0B3048] rounded border-[#E6E2D6] focus:ring-[#0B3048]"
                    />
                    <Label htmlFor="clear-existing" className="cursor-pointer text-xs text-[#4A463B]">
                        Replace all existing placement data with this upload
                    </Label>
                </div>

                {/* Upload Button */}
                <Button
                    onClick={handleUpload}
                    disabled={!file || uploading}
                    className="w-full bg-[#0B3048] hover:bg-[#061A27] text-[#F2F0E9] font-bold text-sm h-11 shadow-xs transition-all hover:-translate-y-0.5"
                >
                    {uploading ? (
                        <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin text-[#B9F12F]" />
                            Processing &amp; Uploading Data...
                        </>
                    ) : (
                        <>
                            <Upload className="w-4 h-4 mr-2 text-[#B9F12F]" />
                            Upload Placement Data
                        </>
                    )}
                </Button>

                {/* Message */}
                {message && (
                    <div className={`flex items-start gap-3 p-4 rounded-xl border ${message.type === 'success'
                            ? 'bg-[#B9F12F]/15 border-[#B9F12F]/40 text-[#0B3048]'
                            : 'bg-rose-50 border-rose-200 text-rose-800'
                        }`}>
                        {message.type === 'success' ? (
                            <CheckCircle2 className="w-5 h-5 text-[#0B3048] flex-shrink-0 mt-0.5" />
                        ) : (
                            <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
                        )}
                        <p className="text-xs font-medium leading-relaxed">
                            {message.text}
                        </p>
                    </div>
                )}
            </CardContent>
        </Card>
    )
}
