import crypto from 'crypto'

export type AllowedDocExtension = 'pdf' | 'doc' | 'docx' | 'xls' | 'xlsx' | 'csv'

export interface FileValidationResult {
    ok: boolean
    extension: AllowedDocExtension | null
    sanitizedName: string
    error?: string
}

const MIME_BY_EXT: Record<AllowedDocExtension, string[]> = {
    pdf: ['application/pdf'],
    doc: ['application/msword'],
    docx: [
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/zip',
        'application/octet-stream',
    ],
    xls: [
        'application/vnd.ms-excel',
        'application/octet-stream',
    ],
    xlsx: [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/zip',
        'application/octet-stream',
    ],
    csv: ['text/csv', 'application/csv', 'text/plain', 'application/vnd.ms-excel'],
}

function startsWithBytes(buffer: Buffer, signature: number[]): boolean {
    if (buffer.length < signature.length) return false
    for (let i = 0; i < signature.length; i++) {
        if (buffer[i] !== signature[i]) return false
    }
    return true
}

/**
 * Detects known executable / script payloads disguised as documents.
 */
export function hasExecutableSignature(buffer: Buffer): boolean {
    if (buffer.length < 2) return false
    // PE/EXE/DLL ("MZ")
    if (startsWithBytes(buffer, [0x4d, 0x5a])) return true
    // ELF binary
    if (startsWithBytes(buffer, [0x7f, 0x45, 0x4c, 0x46])) return true
    // Java class / Mach-O fat binary
    if (startsWithBytes(buffer, [0xca, 0xfe, 0xba, 0xbe])) return true
    // Mach-O 64-bit little/big endian
    if (startsWithBytes(buffer, [0xcf, 0xfa, 0xed, 0xfe]) || startsWithBytes(buffer, [0xfe, 0xed, 0xfa, 0xcf])) return true
    // Shell / script shebang ("#!")
    if (startsWithBytes(buffer, [0x23, 0x21])) return true
    return false
}

/**
 * Verifies real magic-byte signature matches the claimed document extension.
 */
export function matchesMagicBytes(buffer: Buffer, ext: AllowedDocExtension): boolean {
    if (!buffer || buffer.length === 0) return false
    if (hasExecutableSignature(buffer)) return false

    switch (ext) {
        case 'pdf':
            // %PDF-
            return startsWithBytes(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d])
        case 'doc':
        case 'xls':
            // OLE2 Compound Binary Format
            return startsWithBytes(buffer, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
        case 'docx':
        case 'xlsx':
            // ZIP / OOXML container
            return (
                startsWithBytes(buffer, [0x50, 0x4b, 0x03, 0x04]) ||
                startsWithBytes(buffer, [0x50, 0x4b, 0x05, 0x06]) ||
                startsWithBytes(buffer, [0x50, 0x4b, 0x07, 0x08])
            )
        case 'csv': {
            // Reject binary null bytes and obvious HTML/script payloads
            const sample = buffer.subarray(0, Math.min(buffer.length, 4096))
            if (sample.includes(0x00)) return false
            const text = sample.toString('utf8').trimStart().toLowerCase()
            if (text.startsWith('<!doctype html') || text.startsWith('<html') || text.startsWith('<script')) {
                return false
            }
            return true
        }
        default:
            return false
    }
}

/**
 * Rejects path traversal attempts and produces a safe base filename.
 */
export function sanitizeUploadFilename(originalName: string): {
    safeName: string
    hasTraversal: boolean
    extension: string
} {
    const raw = String(originalName || '').trim()
    const hasTraversal = raw.includes('..') || raw.includes('/') || raw.includes('\\') || raw.includes('\0')
    const base = raw.split(/[\\/]/).pop() || 'file'
    const lastDot = base.lastIndexOf('.')
    const ext = lastDot >= 0 ? base.slice(lastDot + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : ''
    const stem = (lastDot >= 0 ? base.slice(0, lastDot) : base)
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .replace(/_+/g, '_')
        .slice(0, 60) || 'document'

    return {
        safeName: ext ? `${stem}.${ext}` : stem,
        hasTraversal,
        extension: ext,
    }
}

/**
 * Generates a collision-resistant random storage filename preserving a validated extension.
 */
export function generateSafeStorageFilename(ext: AllowedDocExtension): string {
    return `${Date.now()}_${crypto.randomBytes(12).toString('hex')}.${ext}`
}

/**
 * Performs comprehensive server-side validation for uploaded files:
 * - Path traversal rejection
 * - Extension allowlist
 * - Optional MIME check (when browser provides one)
 * - Size cap
 * - Real file-signature / magic-byte verification
 * - Executable signature rejection
 */
export function validateUploadedFile(
    buffer: Buffer,
    fileName: string,
    mimeType: string | undefined,
    options: {
        allowedExtensions: AllowedDocExtension[]
        maxBytes: number
    }
): FileValidationResult {
    const { safeName, hasTraversal, extension } = sanitizeUploadFilename(fileName)

    if (hasTraversal) {
        return {
            ok: false,
            extension: null,
            sanitizedName: safeName,
            error: 'Invalid filename.',
        }
    }

    if (!buffer || buffer.length === 0) {
        return {
            ok: false,
            extension: null,
            sanitizedName: safeName,
            error: 'Uploaded file is empty.',
        }
    }

    if (buffer.length > options.maxBytes) {
        const mb = (options.maxBytes / (1024 * 1024)).toFixed(0)
        return {
            ok: false,
            extension: null,
            sanitizedName: safeName,
            error: `File size exceeds the ${mb}MB limit.`,
        }
    }

    const ext = extension as AllowedDocExtension
    if (!options.allowedExtensions.includes(ext)) {
        return {
            ok: false,
            extension: null,
            sanitizedName: safeName,
            error: `Invalid file type. Allowed formats: ${options.allowedExtensions.map((e) => e.toUpperCase()).join(', ')}.`,
        }
    }

    // If browser supplied a MIME type, verify it matches expected values for this extension
    const cleanMime = (mimeType || '').trim().toLowerCase()
    if (cleanMime && cleanMime !== 'application/octet-stream') {
        const allowedMimes = MIME_BY_EXT[ext] || []
        if (!allowedMimes.includes(cleanMime)) {
            return {
                ok: false,
                extension: null,
                sanitizedName: safeName,
                error: 'Uploaded file MIME type does not match its extension.',
            }
        }
    }

    // Verify actual file content signature (never trust extension/MIME alone)
    if (hasExecutableSignature(buffer)) {
        return {
            ok: false,
            extension: null,
            sanitizedName: safeName,
            error: 'Executable or script files are not allowed.',
        }
    }

    if (!matchesMagicBytes(buffer, ext)) {
        return {
            ok: false,
            extension: null,
            sanitizedName: safeName,
            error: 'File contents do not match the declared file format.',
        }
    }

    return {
        ok: true,
        extension: ext,
        sanitizedName: safeName,
    }
}
