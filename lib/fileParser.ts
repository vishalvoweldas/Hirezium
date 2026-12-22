import {
    parseWorkbookSheet,
    applyColumnMapping,
    isValidEmailAddress,
} from './excel-parser'

export interface ParsedFileResult {
    emails: string[]
    exportTimestamp?: Date
}

/**
 * Extract normalized candidate email addresses from an Excel file buffer.
 * Uses the shared header-aware Excel parser (with fallback to scanning all cells
 * when a spreadsheet has no recognizable email header).
 */
export async function parseExcelFile(buffer: Buffer): Promise<ParsedFileResult> {
    try {
        const sheet = parseWorkbookSheet(buffer)
        const mapped = applyColumnMapping(sheet.rawRows, sheet.detectedMapping)

        let emails: string[] = []
        if (sheet.detectedMapping.email) {
            emails = mapped.rows
                .filter((r) => r.status === 'valid' || r.status === 'missing_name')
                .map((r) => r.normalizedEmail)
        } else {
            // Fallback: scan every cell in the sheet for valid email addresses
            const seen = new Set<string>()
            for (const row of sheet.rawRows) {
                for (const value of Object.values(row.values)) {
                    const candidate = String(value || '').trim().toLowerCase()
                    if (isValidEmailAddress(candidate) && !seen.has(candidate)) {
                        seen.add(candidate)
                        emails.push(candidate)
                    }
                }
            }
        }

        return {
            emails: Array.from(new Set(emails)),
            exportTimestamp: sheet.exportTimestamp,
        }
    } catch (error) {
        console.error('Error parsing Excel file:', error)
        throw new Error('Failed to parse Excel file. Please ensure it is a valid .xlsx or .xls file.')
    }
}

export async function parsePDFFile(_buffer: Buffer): Promise<ParsedFileResult> {
    throw new Error('PDF parsing is currently not supported. Please use Excel (.xlsx or .xls) files instead.')
}

export async function parseUploadedFile(
    buffer: Buffer,
    filename: string
): Promise<ParsedFileResult> {
    const extension = filename.toLowerCase().split('.').pop()

    if (extension === 'xlsx' || extension === 'xls' || extension === 'csv') {
        return parseExcelFile(buffer)
    } else if (extension === 'pdf') {
        throw new Error('PDF support is temporarily disabled. Please use Excel (.xlsx or .xls) files.')
    } else {
        throw new Error('Unsupported file format. Please upload .xlsx, .xls, or .csv files.')
    }
}

export function isValidEmail(email: string): boolean {
    return isValidEmailAddress(email)
}
