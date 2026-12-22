import crypto from 'crypto'
import { FileScanStatus } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { logSecurityEvent } from '@/lib/audit-log'
import { isMalwareScanningEnabled } from '@/lib/malware-scanner'

export type ManagedFileResourceType =
    | 'RESUME'
    | 'STAGE_UPLOAD'
    | 'PLACEMENT_UPLOAD'
    | 'EXTERNAL_IMPORT'

/**
 * Strictly server-authoritative scan state transitions.
 * - No direct jump from SCAN_FAILED or LEGACY_UNSCANNED to CLEAN without re-scanning.
 * - QUARANTINED is terminal via normal scanner updates.
 */
const ALLOWED_TRANSITIONS: Record<FileScanStatus, FileScanStatus[]> = {
    PENDING_SCAN: ['CLEAN', 'QUARANTINED', 'SCAN_FAILED'],
    SCAN_FAILED: ['PENDING_SCAN', 'QUARANTINED'],
    LEGACY_UNSCANNED: ['PENDING_SCAN', 'QUARANTINED'],
    CLEAN: ['QUARANTINED'],
    QUARANTINED: [],
}

export function computeFileChecksum(buffer: Buffer): string {
    return crypto.createHash('sha256').update(buffer).digest('hex')
}

export function isValidScanTransition(from: FileScanStatus, to: FileScanStatus): boolean {
    return (ALLOWED_TRANSITIONS[from] || []).includes(to)
}

export interface ScanAccessCheckResult {
    allowed: boolean
    status: FileScanStatus
    reason?: string
    checksum?: string
}

/**
 * Fail-closed gate used before ANY preview, download, signing, parsing,
 * spreadsheet import, or AI ingestion of an uploaded file.
 *
 * - Missing scan record (historical/legacy upload) => LEGACY_UNSCANNED (BLOCKED)
 * - PENDING_SCAN / QUARANTINED / SCAN_FAILED => BLOCKED
 * - Checksum mismatch => BLOCKED (prevents stale CLEAN result on replaced file)
 * - ONLY verified CLEAN record with matching checksum => ALLOWED
 */
export async function checkFileScanAccess(
    publicId: string,
    options: { expectedChecksum?: string; actorId?: string | null; actorRole?: string | null } = {}
): Promise<ScanAccessCheckResult> {
    const record = await prisma.fileScanRecord.findUnique({
        where: { publicId },
        select: {
            id: true,
            status: true,
            sha256Checksum: true,
        },
    })

    if (!record) {
        if (!isMalwareScanningEnabled()) {
            console.warn(
                JSON.stringify({
                    type: 'MALWARE_SCAN_DEFERRED',
                    timestamp: new Date().toISOString(),
                    publicId,
                    status: 'LEGACY_UNSCANNED',
                })
            )
            return {
                allowed: true,
                status: 'LEGACY_UNSCANNED',
                reason: 'Malware scanning is temporarily deferred; file is unscanned.',
            }
        }
        logSecurityEvent({
            action: 'FILE_ACCESS_BLOCKED_UNSCANNED',
            actorId: options.actorId ?? null,
            actorRole: options.actorRole ?? null,
            targetType: 'FileScanRecord',
            targetId: publicId,
            metadata: { status: 'LEGACY_UNSCANNED' },
        })
        return {
            allowed: false,
            status: 'LEGACY_UNSCANNED',
            reason: 'This file has not yet passed malware scanning.',
        }
    }

    if (
        options.expectedChecksum &&
        options.expectedChecksum.toLowerCase() !== record.sha256Checksum.toLowerCase()
    ) {
        logSecurityEvent({
            action: 'FILE_SCAN_QUARANTINED',
            actorId: options.actorId ?? null,
            actorRole: options.actorRole ?? null,
            targetType: 'FileScanRecord',
            targetId: publicId,
            metadata: { reason: 'checksum_mismatch' },
        })
        return {
            allowed: false,
            status: 'QUARANTINED',
            reason: 'File integrity mismatch detected.',
            checksum: record.sha256Checksum,
        }
    }

    if (record.status !== 'CLEAN') {
        // QUARANTINED files always remain blocked even when scanning is deferred.
        if (!isMalwareScanningEnabled() && record.status !== 'QUARANTINED') {
            console.warn(
                JSON.stringify({
                    type: 'MALWARE_SCAN_DEFERRED',
                    timestamp: new Date().toISOString(),
                    publicId,
                    status: record.status,
                })
            )
            return {
                allowed: true,
                status: record.status,
                reason: 'Malware scanning is temporarily deferred; file is unscanned.',
                checksum: record.sha256Checksum,
            }
        }
        logSecurityEvent({
            action: 'FILE_ACCESS_BLOCKED_UNSCANNED',
            actorId: options.actorId ?? null,
            actorRole: options.actorRole ?? null,
            targetType: 'FileScanRecord',
            targetId: publicId,
            metadata: { status: record.status },
        })
        const reasons: Record<FileScanStatus, string> = {
            PENDING_SCAN: 'File is pending malware verification.',
            QUARANTINED: 'File has been quarantined and cannot be accessed.',
            SCAN_FAILED: 'File malware scan failed; access is blocked.',
            LEGACY_UNSCANNED: 'Legacy file has not yet passed malware scanning.',
            CLEAN: '',
        }
        return {
            allowed: false,
            status: record.status,
            reason: reasons[record.status],
            checksum: record.sha256Checksum,
        }
    }

    return {
        allowed: true,
        status: 'CLEAN',
        checksum: record.sha256Checksum,
    }
}

/**
 * Registers a newly uploaded (or replacement) file as PENDING_SCAN.
 * Replacing an existing publicId ALWAYS invalidates any previous CLEAN scan result.
 */
export async function registerPendingFileUpload(params: {
    ownerId: string
    resourceType: ManagedFileResourceType
    resourceId?: string | null
    publicId: string
    originalFilename: string
    mimeType: string
    sizeBytes: number
    sha256Checksum: string
}) {
    const record = await prisma.fileScanRecord.upsert({
        where: { publicId: params.publicId },
        create: {
            ownerId: params.ownerId,
            resourceType: params.resourceType,
            resourceId: params.resourceId ?? null,
            publicId: params.publicId,
            originalFilename: params.originalFilename,
            mimeType: params.mimeType,
            sizeBytes: params.sizeBytes,
            sha256Checksum: params.sha256Checksum,
            status: 'PENDING_SCAN',
            retryCount: 0,
        },
        update: {
            ownerId: params.ownerId,
            resourceType: params.resourceType,
            resourceId: params.resourceId ?? null,
            originalFilename: params.originalFilename,
            mimeType: params.mimeType,
            sizeBytes: params.sizeBytes,
            sha256Checksum: params.sha256Checksum,
            // Invalidate any prior CLEAN result when a file is replaced
            status: 'PENDING_SCAN',
            scannerName: null,
            scannerVersion: null,
            scannedAt: null,
            resultMetadata: undefined,
            retryCount: 0,
        },
    })

    logSecurityEvent({
        action: 'FILE_UPLOAD_ACCEPTED',
        actorId: params.ownerId,
        targetType: 'FileScanRecord',
        targetId: record.id,
        metadata: {
            resourceType: params.resourceType,
            sizeBytes: params.sizeBytes,
            status: 'PENDING_SCAN',
        },
    })

    return record
}

/**
 * Applies a server-authoritative scan result bound to the exact publicId AND sha256Checksum.
 * Rejects stale checksums and invalid state transitions.
 */
export async function applyVerifiedScanResult(params: {
    publicId: string
    sha256Checksum: string
    nextStatus: FileScanStatus
    scannerName: string
    scannerVersion?: string | null
    resultMetadata?: Record<string, unknown>
}) {
    const existing = await prisma.fileScanRecord.findUnique({
        where: { publicId: params.publicId },
    })
    if (!existing) {
        return { ok: false as const, error: 'File scan record not found.' }
    }

    if (existing.sha256Checksum.toLowerCase() !== params.sha256Checksum.toLowerCase()) {
        return { ok: false as const, error: 'Checksum mismatch — stale or forged scan result rejected.' }
    }

    if (!isValidScanTransition(existing.status, params.nextStatus)) {
        return {
            ok: false as const,
            error: `Invalid scan state transition: ${existing.status} -> ${params.nextStatus}.`,
        }
    }

    const updated = await prisma.fileScanRecord.update({
        where: { id: existing.id },
        data: {
            status: params.nextStatus,
            scannerName: params.scannerName,
            scannerVersion: params.scannerVersion ?? null,
            scannedAt: new Date(),
            resultMetadata: (params.resultMetadata as any) ?? undefined,
            ...(params.nextStatus === 'SCAN_FAILED' ? { retryCount: { increment: 1 } } : {}),
        },
    })

    const auditAction =
        params.nextStatus === 'CLEAN'
            ? 'FILE_SCAN_CLEAN'
            : params.nextStatus === 'QUARANTINED'
                ? 'FILE_SCAN_QUARANTINED'
                : params.nextStatus === 'SCAN_FAILED'
                    ? 'FILE_SCAN_FAILED'
                    : 'FILE_SCAN_RETRY'

    logSecurityEvent({
        action: auditAction,
        targetType: 'FileScanRecord',
        targetId: updated.id,
        metadata: {
            scannerName: params.scannerName,
            nextStatus: params.nextStatus,
        },
    })

    return { ok: true as const, record: updated }
}
