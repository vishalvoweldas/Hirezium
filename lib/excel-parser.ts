import * as XLSX from 'xlsx'

export interface ColumnMapping {
    fullName: string | null
    firstName: string | null
    middleName: string | null
    lastName: string | null
    email: string | null
}

export type RecipientValidationStatus =
    | 'valid'
    | 'missing_name'
    | 'invalid_email'
    | 'duplicate'
    | 'empty'

export interface ParsedRecipientRow {
    rowNumber: number
    name: string
    firstName: string
    middleName: string
    lastName: string
    email: string
    normalizedEmail: string
    status: RecipientValidationStatus
    issues: string[]
    extra: Record<string, string>
}

export interface ParsedWorkbookSheet {
    sheetNames: string[]
    selectedSheet: string
    headers: string[]
    rawRows: Array<{ rowNumber: number; values: Record<string, string> }>
    totalRawRows: number
    detectedMapping: ColumnMapping
    exportTimestamp?: Date
}

export interface MappedRecipientsResult {
    rows: ParsedRecipientRow[]
    counts: {
        total: number
        valid: number
        missingName: number
        invalidEmail: number
        duplicate: number
        empty: number
    }
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/**
 * Normalizes a spreadsheet column header:
 * - Strips BOM (\uFEFF)
 * - Trims whitespace
 * - Lowercases
 * - Replaces underscores, hyphens, punctuation with single spaces
 */
export function normalizeHeader(header: string): string {
    return String(header || '')
        .replace(/^\uFEFF/, '')
        .trim()
        .toLowerCase()
        .replace(/[_\-./\\()[\]{}:;,!?#*]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
}

/**
 * Checks whether a normalized header looks like an email column.
 */
function isEmailHeader(norm: string): boolean {
    if (!norm) return false
    const exact = [
        'email',
        'email address',
        'email id',
        'personal email',
        'candidate email',
        'candidate email id',
        'applicant email',
        'e mail',
        'e mail address',
        'mail',
        'mail id',
        'emailaddr',
    ]
    if (exact.includes(norm)) return true
    return /\b(e ?mail|mail id)\b/.test(norm)
}

/**
 * Automatically detects the best matching column headers for name and email.
 * Crucial fix: Email headers are EXCLUDED from name matching so columns like
 * "Candidate Email" or "Candidate Email ID" can NEVER be picked as the name column.
 */
export function detectColumnMapping(headers: string[]): ColumnMapping {
    const entries = headers.map((raw) => ({ raw, norm: normalizeHeader(raw) }))

    // 1. Detect Email column
    const emailExactPriority = [
        'email',
        'email address',
        'email id',
        'candidate email',
        'candidate email id',
        'personal email',
        'applicant email',
        'e mail',
        'e mail address',
        'mail id',
        'mail',
    ]
    let emailCol: string | null = null
    for (const target of emailExactPriority) {
        const hit = entries.find((e) => e.norm === target)
        if (hit) {
            emailCol = hit.raw
            break
        }
    }
    if (!emailCol) {
        emailCol = entries.find((e) => isEmailHeader(e.norm))?.raw || null
    }

    // Filter out email columns from all name detection passes!
    const nonEmailEntries = entries.filter((e) => e.raw !== emailCol && !isEmailHeader(e.norm))

    // 2. Detect Full Name column
    const fullNamePriority = [
        'full name',
        'candidate name',
        'candidate full name',
        'applicant name',
        'applicant full name',
        'student name',
        'name',
        'employee name',
        'person name',
        'contact name',
    ]
    let fullNameCol: string | null = null
    for (const target of fullNamePriority) {
        const hit = nonEmailEntries.find((e) => e.norm === target)
        if (hit) {
            fullNameCol = hit.raw
            break
        }
    }

    // 3. Detect First / Middle / Last Name columns
    const firstNamePriority = ['first name', 'firstname', 'given name', 'fname']
    const middleNamePriority = ['middle name', 'middlename', 'mname']
    const lastNamePriority = ['last name', 'lastname', 'surname', 'family name', 'lname']

    const findByPriority = (priorities: string[], exclude: Set<string>) => {
        for (const target of priorities) {
            const hit = nonEmailEntries.find((e) => !exclude.has(e.raw) && e.norm === target)
            if (hit) return hit.raw
        }
        return null
    }

    const used = new Set<string>()
    if (fullNameCol) used.add(fullNameCol)

    const firstNameCol = findByPriority(firstNamePriority, used)
    if (firstNameCol) used.add(firstNameCol)

    const middleNameCol = findByPriority(middleNamePriority, used)
    if (middleNameCol) used.add(middleNameCol)

    const lastNameCol = findByPriority(lastNamePriority, used)
    if (lastNameCol) used.add(lastNameCol)

    // Fallback: if neither fullName nor firstName found, try substring match for "name"
    // excluding company/job/file/user-agent style columns and email columns.
    if (!fullNameCol && !firstNameCol) {
        const fallback = nonEmailEntries.find(
            (e) =>
                /\bname\b/.test(e.norm) &&
                !/\b(company|job|role|position|college|school|university|file|sheet|city|state|country|bank|father|mother)\b/.test(
                    e.norm
                )
        )
        if (fallback) {
            fullNameCol = fallback.raw
        }
    }

    return {
        fullName: fullNameCol,
        firstName: firstNameCol,
        middleName: middleNameCol,
        lastName: lastNameCol,
        email: emailCol,
    }
}

/**
 * Strips spreadsheet formula injection characters (=, +, -, @) at the start of text values
 * while preserving Unicode and multilingual names and valid email addresses.
 */
export function sanitizeSpreadsheetText(value: unknown, isEmail = false): string {
    if (value === null || value === undefined) return ''
    const str = String(value).replace(/^\uFEFF/, '').trim()
    if (!str) return ''
    if (isEmail) return str
    if (/^[=+\-@]/.test(str)) {
        return str.replace(/^[=+\-@]+/, '').trim()
    }
    return str
}

export function isValidEmailAddress(email: string): boolean {
    if (!email) return false
    return EMAIL_REGEX.test(email.trim())
}

/**
 * Reads an Excel (.xlsx, .xls) or CSV buffer/ArrayBuffer and extracts worksheet headers and rows.
 */
export function parseWorkbookSheet(
    input: ArrayBuffer | Buffer,
    sheetName?: string
): ParsedWorkbookSheet {
    const workbook = XLSX.read(input, { type: input instanceof ArrayBuffer ? 'array' : 'buffer' })
    const availableSheets = workbook.SheetNames.filter((s) => s !== 'SysMetadata')
    if (availableSheets.length === 0) {
        throw new Error('The uploaded spreadsheet contains no readable worksheets.')
    }

    const selectedSheet =
        sheetName && availableSheets.includes(sheetName)
            ? sheetName
            : availableSheets[0]

    const worksheet = workbook.Sheets[selectedSheet]
    const matrix = XLSX.utils.sheet_to_json<any[]>(worksheet, {
        header: 1,
        defval: '',
        blankrows: true,
    })

    // Find the first non-empty row to treat as header row
    let headerRowIndex = -1
    for (let i = 0; i < matrix.length; i++) {
        const row = matrix[i]
        if (Array.isArray(row) && row.some((cell) => String(cell ?? '').trim() !== '')) {
            headerRowIndex = i
            break
        }
    }

    if (headerRowIndex === -1) {
        return {
            sheetNames: availableSheets,
            selectedSheet,
            headers: [],
            rawRows: [],
            totalRawRows: 0,
            detectedMapping: {
                fullName: null,
                firstName: null,
                middleName: null,
                lastName: null,
                email: null,
            },
        }
    }

    const rawHeaderRow = matrix[headerRowIndex]
    const seenHeaders = new Map<string, number>()
    const headers: string[] = rawHeaderRow.map((cell, idx) => {
        let h = String(cell ?? '').replace(/^\uFEFF/, '').trim()
        if (!h) h = `Column ${idx + 1}`
        const count = seenHeaders.get(h) || 0
        seenHeaders.set(h, count + 1)
        return count > 0 ? `${h} (${count + 1})` : h
    })

    const rawRows: Array<{ rowNumber: number; values: Record<string, string> }> = []
    for (let r = headerRowIndex + 1; r < matrix.length; r++) {
        const row = matrix[r]
        if (!Array.isArray(row)) continue
        const values: Record<string, string> = {}
        let hasAnyValue = false
        for (let c = 0; c < headers.length; c++) {
            const val = row[c] === null || row[c] === undefined ? '' : String(row[c]).trim()
            values[headers[c]] = val
            if (val !== '') hasAnyValue = true
        }
        if (hasAnyValue) {
            rawRows.push({
                rowNumber: r + 1, // 1-based Excel row number
                values,
            })
        }
    }

    // Optional SysMetadata export timestamp (used by recruitment stage uploads)
    let exportTimestamp: Date | undefined
    if (workbook.SheetNames.includes('SysMetadata')) {
        const metaSheet = workbook.Sheets['SysMetadata']
        const metaData = XLSX.utils.sheet_to_json<any>(metaSheet)
        if (metaData.length > 0 && metaData[0].ExportTimestamp) {
            const dt = new Date(metaData[0].ExportTimestamp)
            if (!isNaN(dt.getTime())) exportTimestamp = dt
        }
    }

    return {
        sheetNames: availableSheets,
        selectedSheet,
        headers,
        rawRows,
        totalRawRows: rawRows.length,
        detectedMapping: detectColumnMapping(headers),
        exportTimestamp,
    }
}

/**
 * Applies a column mapping to parsed raw rows, preserving exact name spelling/Unicode,
 * combining First + Middle + Last when Full Name is unavailable, and validating/deduplicating emails.
 */
export function applyColumnMapping(
    rawRows: Array<{ rowNumber: number; values: Record<string, string> }>,
    mapping: ColumnMapping
): MappedRecipientsResult {
    const seenEmails = new Set<string>()
    const rows: ParsedRecipientRow[] = []
    const counts = {
        total: rawRows.length,
        valid: 0,
        missingName: 0,
        invalidEmail: 0,
        duplicate: 0,
        empty: 0,
    }

    const mappedCols = new Set(
        [mapping.fullName, mapping.firstName, mapping.middleName, mapping.lastName, mapping.email].filter(
            Boolean
        ) as string[]
    )

    for (const raw of rawRows) {
        const rawFullName = mapping.fullName ? sanitizeSpreadsheetText(raw.values[mapping.fullName]) : ''
        const rawFirst = mapping.firstName ? sanitizeSpreadsheetText(raw.values[mapping.firstName]) : ''
        const rawMiddle = mapping.middleName ? sanitizeSpreadsheetText(raw.values[mapping.middleName]) : ''
        const rawLast = mapping.lastName ? sanitizeSpreadsheetText(raw.values[mapping.lastName]) : ''
        const rawEmail = mapping.email ? sanitizeSpreadsheetText(raw.values[mapping.email], true) : ''

        const combinedName = rawFullName || [rawFirst, rawMiddle, rawLast].filter(Boolean).join(' ').trim()

        // Derive firstName / lastName if only full name was supplied
        let firstName = rawFirst
        let lastName = rawLast
        if (!firstName && combinedName) {
            const parts = combinedName.split(/\s+/)
            firstName = parts[0] || ''
            if (!lastName && parts.length > 1) {
                lastName = parts.slice(1).join(' ')
            }
        }

        const extra: Record<string, string> = {}
        for (const [k, v] of Object.entries(raw.values)) {
            if (!mappedCols.has(k) && v) {
                extra[k] = sanitizeSpreadsheetText(v)
            }
        }

        const normalizedEmail = rawEmail.toLowerCase()
        const issues: string[] = []
        let status: RecipientValidationStatus = 'valid'

        if (!combinedName && !rawEmail) {
            status = 'empty'
            issues.push('Empty row')
            counts.empty++
        } else if (!rawEmail || !isValidEmailAddress(normalizedEmail)) {
            status = 'invalid_email'
            issues.push(rawEmail ? 'Invalid email format' : 'Missing email address')
            if (!combinedName) issues.push('Missing candidate name')
            counts.invalidEmail++
        } else if (seenEmails.has(normalizedEmail)) {
            status = 'duplicate'
            issues.push('Duplicate email address')
            counts.duplicate++
        } else {
            seenEmails.add(normalizedEmail)
            if (!combinedName) {
                status = 'missing_name'
                issues.push('Missing candidate name')
                counts.missingName++
            } else {
                counts.valid++
            }
        }

        rows.push({
            rowNumber: raw.rowNumber,
            name: combinedName,
            firstName,
            middleName: rawMiddle,
            lastName,
            email: rawEmail,
            normalizedEmail,
            status,
            issues,
            extra,
        })
    }

    return { rows, counts }
}

/**
 * Builds a downloadable sample Excel workbook buffer with supported headers and fictional data.
 */
export function generateSampleExcelArrayBuffer(): ArrayBuffer {
    const sampleRows = [
        {
            'Full Name': 'Aarav Sharma',
            'Email Address': 'aarav.sharma@example.com',
            'Job Title': 'Frontend Engineer',
            Stage: 'Shortlisted',
        },
        {
            'Full Name': 'Priya Nair',
            'Email Address': 'priya.nair@example.com',
            'Job Title': 'Product Designer',
            Stage: 'Interview',
        },
        {
            'Full Name': 'Rohan Kulkarni',
            'Email Address': 'rohan.kulkarni@example.com',
            'Job Title': 'Backend Developer',
            Stage: 'Under Review',
        },
    ]
    const ws = XLSX.utils.json_to_sheet(sampleRows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Candidates')
    return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
}
