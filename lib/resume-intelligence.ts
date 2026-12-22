import zlib from 'zlib'
import { extractTaxonomyTermsFromText } from './skill-taxonomy'

export type ResumeParseStatus =
    | 'INDEXED'
    | 'SCANNED_OR_IMAGE_ONLY'
    | 'UNSUPPORTED_FORMAT'
    | 'PARSE_FAILED'
    | 'EMPTY'

export interface ResumeExtractionResult {
    text: string
    status: ResumeParseStatus
    charCount: number
    error?: string
}

export interface ExtractedResumeData {
    skills: string[]
    qualifications: string[]
    certifications: string[]
    languages: string[]
    domains: string[]
    roles: string[]
    provenance: Record<string, { source: 'RESUME'; snippet: string }>
    extractedAt: string
    charCount: number
}

export interface EmploymentEntryInput {
    jobTitle?: string | null
    company?: string | null
    startDate?: Date | string | null
    endDate?: Date | string | null
    isCurrent?: boolean
    description?: string | null
}

export interface EmploymentSummary {
    fullTimeYears: number
    internshipYears: number
    hasEmploymentRecords: boolean
    classification: 'FRESHER' | 'EXPERIENCED' | 'UNKNOWN'
    isInternshipOnly: boolean
}

const INTERN_RE = /\b(intern|internship|trainee|apprentice|student\s+intern)\b/i

/**
 * Merges overlapping [startMs, endMs] intervals and returns total months.
 * Prevents double-counting concurrent roles.
 */
function sumMergedIntervalMonths(intervals: Array<[number, number]>): number {
    if (intervals.length === 0) return 0
    const sorted = [...intervals].sort((a, b) => a[0] - b[0])
    const merged: Array<[number, number]> = [sorted[0]]
    for (let i = 1; i < sorted.length; i++) {
        const [s, e] = sorted[i]
        const prev = merged[merged.length - 1]
        if (s <= prev[1]) {
            prev[1] = Math.max(prev[1], e)
        } else {
            merged.push([s, e])
        }
    }
    const MS_PER_MONTH = 1000 * 60 * 60 * 24 * 30.4375
    const totalMs = merged.reduce((sum, [s, e]) => sum + Math.max(0, e - s), 0)
    return totalMs / MS_PER_MONTH
}

/**
 * Computes non-overlapping full-time vs internship experience.
 * Never classifies a candidate as EXPERIENCED solely because an internship exists.
 */
export function computeEmploymentSummary(
    experiences: EmploymentEntryInput[] | undefined | null,
    reportedExperienceYears: number | null | undefined
): EmploymentSummary {
    const valid = (experiences || []).filter((e) => e && e.startDate)
    const now = Date.now()
    const ftIntervals: Array<[number, number]> = []
    const internIntervals: Array<[number, number]> = []

    for (const exp of valid) {
        const start = new Date(exp.startDate as string | Date).getTime()
        const end = exp.isCurrent || !exp.endDate
            ? now
            : new Date(exp.endDate as string | Date).getTime()
        if (Number.isNaN(start) || Number.isNaN(end) || end < start) continue

        if (INTERN_RE.test(exp.jobTitle || '')) {
            internIntervals.push([start, end])
        } else {
            ftIntervals.push([start, end])
        }
    }

    const fullTimeYears = Number((sumMergedIntervalMonths(ftIntervals) / 12).toFixed(2))
    const internshipYears = Number((sumMergedIntervalMonths(internIntervals) / 12).toFixed(2))
    const hasEmploymentRecords = valid.length > 0
    const isInternshipOnly = ftIntervals.length === 0 && internIntervals.length > 0

    let classification: EmploymentSummary['classification'] = 'UNKNOWN'
    if (fullTimeYears > 0) {
        classification = 'EXPERIENCED'
    } else if (reportedExperienceYears !== null && reportedExperienceYears !== undefined) {
        classification = reportedExperienceYears === 0 ? 'FRESHER' : 'EXPERIENCED'
    } else if (isInternshipOnly) {
        classification = 'FRESHER'
    }

    return {
        fullTimeYears: fullTimeYears > 0 ? fullTimeYears : Math.max(0, reportedExperienceYears ?? 0),
        internshipYears,
        hasEmploymentRecords,
        classification,
        isInternshipOnly,
    }
}

/**
 * Extracts structured intelligence from raw resume text with provenance snippets.
 * Uses the canonical taxonomy — never invents qualifications or durations.
 */
export function extractIntelligenceFromResumeText(rawText: string): ExtractedResumeData {
    const text = (rawText || '').trim()
    const provenance: Record<string, { source: 'RESUME'; snippet: string }> = {}
    const skills: string[] = []
    const qualifications: string[] = []
    const certifications: string[] = []
    const languages: string[] = []
    const domains: string[] = []
    const roles: string[] = []

    if (!text) {
        return {
            skills,
            qualifications,
            certifications,
            languages,
            domains,
            roles,
            provenance,
            extractedAt: new Date().toISOString(),
            charCount: 0,
        }
    }

    const hits = extractTaxonomyTermsFromText(text)
    for (const h of hits) {
        const key = h.entry.canonical
        provenance[key] = { source: 'RESUME', snippet: h.snippet }
        switch (h.entry.category) {
            case 'SKILL':
                skills.push(key)
                break
            case 'QUALIFICATION':
                qualifications.push(key)
                break
            case 'CERTIFICATION':
                certifications.push(key)
                break
            case 'LANGUAGE':
                languages.push(key)
                break
            case 'DOMAIN':
                domains.push(key)
                break
            case 'ROLE':
                roles.push(key)
                break
        }
    }

    return {
        skills,
        qualifications,
        certifications,
        languages,
        domains,
        roles,
        provenance,
        extractedAt: new Date().toISOString(),
        charCount: text.length,
    }
}

/**
 * Lightweight, zero-dependency DOCX text extractor.
 * Reads `word/document.xml` from the ZIP central directory using Node's built-in `zlib`.
 */
function extractTextFromDocxBuffer(buffer: Buffer): string {
    // Walk local file headers (0x04034b50) to find word/document.xml
    let offset = 0
    while (offset + 30 < buffer.length) {
        const sig = buffer.readUInt32LE(offset)
        if (sig !== 0x04034b50) break
        const compression = buffer.readUInt16LE(offset + 8)
        const compressedSize = buffer.readUInt32LE(offset + 18)
        const fileNameLen = buffer.readUInt16LE(offset + 26)
        const extraLen = buffer.readUInt16LE(offset + 28)
        const nameStart = offset + 30
        const nameEnd = nameStart + fileNameLen
        const dataStart = nameEnd + extraLen
        const entryName = buffer.toString('utf8', nameStart, nameEnd)

        // Handle data descriptor case where compressedSize is 0 in local header
        if (compressedSize === 0) break

        if (entryName === 'word/document.xml') {
            const compressed = buffer.subarray(dataStart, dataStart + compressedSize)
            const xmlBuf = compression === 8 ? zlib.inflateRawSync(compressed) : compressed
            const xml = xmlBuf.toString('utf8')
            return xml
                .replace(/<\/w:p>/g, '\n')
                .replace(/<w:tab\/>/g, ' ')
                .replace(/<[^>]+>/g, '')
                .replace(/&amp;/g, '&')
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .replace(/&quot;/g, '"')
                .replace(/&apos;/g, "'")
                .replace(/\0/g, '')
                .replace(/[ \t]+/g, ' ')
                .trim()
                .slice(0, 100000)
        }
        offset = dataStart + compressedSize
    }
    return ''
}

/**
 * Extracts text with explicit status reporting for PDF, DOCX, TXT, and legacy DOC.
 * Detects scanned/image-only PDFs instead of silently marking them as indexed.
 */
export async function extractResumeTextWithStatus(
    buffer: Buffer,
    mimeType: string,
    fileName: string
): Promise<ResumeExtractionResult> {
    if (!buffer || buffer.length === 0) {
        return { text: '', status: 'EMPTY', charCount: 0 }
    }

    const lowerName = (fileName || '').toLowerCase()
    const isPdf = mimeType === 'application/pdf' || lowerName.endsWith('.pdf')
    const isDocx =
        mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        lowerName.endsWith('.docx')
    const isDoc = mimeType === 'application/msword' || (lowerName.endsWith('.doc') && !isDocx)
    const isTxt = mimeType === 'text/plain' || lowerName.endsWith('.txt')

    if (isTxt) {
        const text = buffer.toString('utf8').replace(/\0/g, '').trim().slice(0, 100000)
        return {
            text,
            status: text.length > 0 ? 'INDEXED' : 'EMPTY',
            charCount: text.length,
        }
    }

    if (isDocx) {
        try {
            const text = extractTextFromDocxBuffer(buffer)
            return {
                text,
                status: text.length >= 20 ? 'INDEXED' : text.length === 0 ? 'EMPTY' : 'SCANNED_OR_IMAGE_ONLY',
                charCount: text.length,
            }
        } catch (err) {
            return {
                text: '',
                status: 'PARSE_FAILED',
                charCount: 0,
                error: err instanceof Error ? err.message : 'DOCX parse failed',
            }
        }
    }

    if (isDoc) {
        return {
            text: '',
            status: 'UNSUPPORTED_FORMAT',
            charCount: 0,
            error: 'Legacy binary .doc format requires conversion to PDF or DOCX for text indexing.',
        }
    }

    if (!isPdf) {
        return {
            text: '',
            status: 'UNSUPPORTED_FORMAT',
            charCount: 0,
            error: `Unsupported file type: ${mimeType || lowerName}`,
        }
    }

    try {
        // pdfjs-dist v5 (used by pdf-parse v2) expects DOMMatrix in Node serverless runtimes
        // where browser globals / @napi-rs/canvas globals are absent (e.g. Vercel Linux).
        const g = globalThis as Record<string, unknown>
        if (typeof g.DOMMatrix === 'undefined') {
            g.DOMMatrix = class DOMMatrix {
                a = 1; b = 0; c = 0; d = 1; e = 0; f = 0
                is2D = true
                constructor(init?: number[] | string) {
                    if (Array.isArray(init) && init.length >= 6) {
                        ;[this.a, this.b, this.c, this.d, this.e, this.f] = init
                    }
                }
                multiply() { return new (g.DOMMatrix as any)() }
                translate() { return new (g.DOMMatrix as any)() }
                scale() { return new (g.DOMMatrix as any)() }
                inverse() { return new (g.DOMMatrix as any)() }
                transformPoint(p: { x?: number; y?: number }) { return { x: p?.x ?? 0, y: p?.y ?? 0 } }
            }
        }
        if (typeof g.ImageData === 'undefined') {
            g.ImageData = class ImageData {}
        }
        if (typeof g.Path2D === 'undefined') {
            g.Path2D = class Path2D {}
        }

        const pdfParseMod: any = await import('pdf-parse')
        let extracted = ''
        if (typeof pdfParseMod.PDFParse === 'function') {
            const parser = new pdfParseMod.PDFParse({ data: buffer })
            try {
                const res = await parser.getText()
                extracted = String(res?.text || '').replace(/\0/g, '').trim().slice(0, 100000)
            } finally {
                if (typeof parser.destroy === 'function') {
                    await parser.destroy().catch(() => {})
                }
            }
        } else {
            const fn = pdfParseMod.default || pdfParseMod
            if (typeof fn === 'function') {
                const res = await fn(buffer)
                extracted = String(res?.text || '').replace(/\0/g, '').trim().slice(0, 100000)
            }
        }

        if (extracted.length < 40 && buffer.length > 5000) {
            return {
                text: extracted,
                status: 'SCANNED_OR_IMAGE_ONLY',
                charCount: extracted.length,
                error: 'PDF appears to be scanned or image-only; OCR is not enabled in this environment.',
            }
        }

        return {
            text: extracted,
            status: extracted.length > 0 ? 'INDEXED' : 'EMPTY',
            charCount: extracted.length,
        }
    } catch (err) {
        return {
            text: '',
            status: 'PARSE_FAILED',
            charCount: 0,
            error: err instanceof Error ? err.message : 'PDF parse failed',
        }
    }
}

/**
 * Backward-compatible helper returning only the extracted text string.
 */
export async function extractTextFromResumeBuffer(
    buffer: Buffer,
    mimeType: string,
    fileName: string
): Promise<string> {
    const res = await extractResumeTextWithStatus(buffer, mimeType, fileName)
    return res.text
}

/**
 * Builds a single normalized search corpus string across ALL candidate fields + extracted resume text.
 * Suitable for PostgreSQL GIN full-text indexing.
 */
export function buildCandidateSearchVector(input: {
    fullName?: string | null
    currentRole?: string | null
    currentCompany?: string | null
    city?: string | null
    state?: string | null
    location?: string | null
    bio?: string | null
    skills?: string[]
    softSkills?: string[]
    educations?: Array<{ qualification?: string | null; degree?: string | null; specialization?: string | null; institution?: string | null }>
    experiences?: Array<{ jobTitle?: string | null; company?: string | null; description?: string | null }>
    certifications?: Array<{ name?: string | null; issuer?: string | null }>
    languages?: Array<{ language?: string | null }>
    preferredLocations?: string[]
    preferredJobTitles?: string[]
    resumeText?: string | null
}): string {
    const parts: string[] = []
    if (input.fullName) parts.push(input.fullName)
    if (input.currentRole) parts.push(input.currentRole)
    if (input.currentCompany) parts.push(input.currentCompany)
    if (input.city) parts.push(input.city)
    if (input.state) parts.push(input.state)
    if (input.location) parts.push(input.location)
    if (input.bio) parts.push(input.bio)
    if (input.skills?.length) parts.push(input.skills.join(' '))
    if (input.softSkills?.length) parts.push(input.softSkills.join(' '))
    if (input.preferredLocations?.length) parts.push(input.preferredLocations.join(' '))
    if (input.preferredJobTitles?.length) parts.push(input.preferredJobTitles.join(' '))

    for (const ed of input.educations || []) {
        parts.push([ed.qualification, ed.degree, ed.specialization, ed.institution].filter(Boolean).join(' '))
    }
    for (const ex of input.experiences || []) {
        parts.push([ex.jobTitle, ex.company, ex.description].filter(Boolean).join(' '))
    }
    for (const cert of input.certifications || []) {
        parts.push([cert.name, cert.issuer].filter(Boolean).join(' '))
    }
    for (const lang of input.languages || []) {
        if (lang.language) parts.push(lang.language)
    }
    if (input.resumeText) {
        parts.push(input.resumeText.slice(0, 20000))
    }

    return parts
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 30000)
}
