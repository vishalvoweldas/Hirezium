'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { X } from 'lucide-react'
import { sanitizeEmailHtml } from '@/lib/html-sanitize'
import {
    CTA_PRESETS,
    isSafeCtaUrl,
    renderCtaButtonHtml,
    type CtaButtonConfig,
    type CtaButtonStyle,
    type CtaButtonAlign,
    type CtaButtonSize,
} from '@/lib/email-format'

interface CtaButtonBuilderProps {
    open: boolean
    initialConfig?: CtaButtonConfig | null
    onClose: () => void
    onSave: (config: CtaButtonConfig) => void
}

export default function CtaButtonBuilder({
    open,
    initialConfig,
    onClose,
    onSave,
}: CtaButtonBuilderProps) {
    const [text, setText] = useState('Apply Now')
    const [url, setUrl] = useState('https://www.hirezium.com/jobs')
    const [style, setStyle] = useState<CtaButtonStyle>('primary')
    const [align, setAlign] = useState<CtaButtonAlign>('center')
    const [size, setSize] = useState<CtaButtonSize>('md')
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        if (open) {
            if (initialConfig) {
                setText(initialConfig.text)
                setUrl(initialConfig.url)
                setStyle(initialConfig.style)
                setAlign(initialConfig.align)
                setSize(initialConfig.size)
            } else {
                setText('Apply Now')
                setUrl('https://www.hirezium.com/jobs')
                setStyle('primary')
                setAlign('center')
                setSize('md')
            }
            setError(null)
        }
    }, [open, initialConfig])

    if (!open) return null

    const applyPreset = (preset: (typeof CTA_PRESETS)[number]) => {
        setText(preset.text)
        setUrl(preset.url)
        setStyle(preset.style)
        setError(null)
    }

    const handleSubmit = () => {
        if (!text.trim()) {
            setError('Button text is required.')
            return
        }
        if (!isSafeCtaUrl(url)) {
            setError('Only valid http://, https:// URLs or {{variable}} links are allowed.')
            return
        }
        onSave({ text: text.trim(), url: url.trim(), style, align, size })
        onClose()
    }

    const previewHtml = isSafeCtaUrl(url)
        ? renderCtaButtonHtml({ text: text || 'Button', url, style, align, size })
        : ''

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-5 shadow-xl space-y-4">
                <div className="flex items-center justify-between border-b pb-2.5">
                    <h3 className="font-bold text-base text-[#061D29]">
                        {initialConfig ? 'Edit CTA Button' : 'Insert CTA Button'}
                    </h3>
                    <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Presets */}
                <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-slate-600">Quick Presets</Label>
                    <div className="flex flex-wrap gap-1.5">
                        {CTA_PRESETS.map((p) => (
                            <button
                                key={p.label}
                                type="button"
                                onClick={() => applyPreset(p)}
                                className="text-[11px] px-2.5 py-1 rounded-full border border-slate-200 bg-[#FAF9F6] hover:bg-[#0B3048] hover:text-white transition-colors"
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <Label className="text-xs font-semibold">Button Text *</Label>
                        <Input value={text} onChange={(e) => setText(e.target.value)} className="h-9 text-sm mt-1" />
                    </div>
                    <div>
                        <Label className="text-xs font-semibold">Destination URL *</Label>
                        <Input
                            value={url}
                            onChange={(e) => {
                                setUrl(e.target.value)
                                setError(null)
                            }}
                            placeholder="https://www.hirezium.com/jobs"
                            className="h-9 text-sm mt-1"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                    <div>
                        <Label className="text-xs font-semibold">Style</Label>
                        <select value={style} onChange={(e) => setStyle(e.target.value as CtaButtonStyle)} className="w-full h-9 px-2 rounded-lg border border-slate-200 text-xs bg-white mt-1">
                            <option value="primary">Primary (Lime)</option>
                            <option value="secondary">Secondary (Navy)</option>
                            <option value="outline">Outline</option>
                        </select>
                    </div>
                    <div>
                        <Label className="text-xs font-semibold">Alignment</Label>
                        <select value={align} onChange={(e) => setAlign(e.target.value as CtaButtonAlign)} className="w-full h-9 px-2 rounded-lg border border-slate-200 text-xs bg-white mt-1">
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                        </select>
                    </div>
                    <div>
                        <Label className="text-xs font-semibold">Size</Label>
                        <select value={size} onChange={(e) => setSize(e.target.value as CtaButtonSize)} className="w-full h-9 px-2 rounded-lg border border-slate-200 text-xs bg-white mt-1">
                            <option value="sm">Small</option>
                            <option value="md">Medium</option>
                            <option value="lg">Large</option>
                        </select>
                    </div>
                </div>

                {error && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 p-2 rounded">{error}</p>}

                {/* Live Email Output Preview */}
                <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-600">Live Email Preview</Label>
                    <div className="p-3 rounded-lg border border-slate-200 bg-[#FAF9F6] min-h-[70px]">
                        {previewHtml ? (
                            <div dangerouslySetInnerHTML={{ __html: sanitizeEmailHtml(previewHtml) }} />
                        ) : (
                            <p className="text-xs text-slate-400 text-center py-4">Enter a valid http:// or https:// URL to preview</p>
                        )}
                    </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
                    <Button type="button" size="sm" onClick={handleSubmit} className="bg-[#0B3048] text-white">
                        {initialConfig ? 'Update Button' : 'Insert Button'}
                    </Button>
                </div>
            </div>
        </div>
    )
}
