/**
 * Structured security audit logger.
 * Redacts credentials, tokens, cookies, and full resume contents automatically.
 */

export type SecurityAuditAction =
    | 'AUTH_LOGIN_SUCCESS'
    | 'AUTH_LOGIN_FAILED'
    | 'AUTH_LOGOUT'
    | 'AUTH_LOGOUT_GLOBAL'
    | 'AUTH_PASSWORD_CHANGED'
    | 'AUTH_ACCOUNT_DELETED'
    | 'RESUME_ACCESSED'
    | 'RESUME_ACCESS_DENIED'
    | 'RESUME_DELETED'
    | 'DATA_EXPORT_APPLICANTS'
    | 'DATA_EXPORT_CANDIDATES'
    | 'EXTERNAL_CANDIDATE_ACCESSED'
    | 'EXTERNAL_CANDIDATE_IMPORTED'
    | 'PERMISSION_CHANGED'
    | 'ADMIN_MFA_ENROLLMENT_STARTED'
    | 'ADMIN_MFA_ENROLLED'
    | 'ADMIN_MFA_VERIFICATION_SUCCESS'
    | 'ADMIN_MFA_VERIFICATION_FAILED'
    | 'ADMIN_MFA_RECOVERY_USED'
    | 'ADMIN_MFA_DISABLED'
    | 'ADMIN_MFA_RECOVERY_CODES_REGENERATED'
    | 'FILE_UPLOAD_ACCEPTED'
    | 'FILE_SCAN_STARTED'
    | 'FILE_SCAN_CLEAN'
    | 'FILE_SCAN_QUARANTINED'
    | 'FILE_SCAN_FAILED'
    | 'FILE_SCAN_RETRY'
    | 'FILE_ACCESS_BLOCKED_UNSCANNED'
    | 'FILE_ACCESS_AUTHORIZED'
    | 'FILE_QUARANTINE_RELEASED'
    | 'FILE_DELETED'

const REDACTED_KEYS = /(password|token|secret|authorization|cookie|resumetext|rawbody|key)/i

function sanitizeMetadata(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
    if (!meta) return undefined
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(meta)) {
        if (REDACTED_KEYS.test(k)) {
            out[k] = '[REDACTED]'
        } else if (typeof v === 'string' && v.length > 200) {
            out[k] = `${v.slice(0, 200)}…`
        } else {
            out[k] = v
        }
    }
    return out
}

export interface SecurityAuditEvent {
    action: SecurityAuditAction
    actorId?: string | null
    actorRole?: string | null
    targetType?: string
    targetId?: string | null
    metadata?: Record<string, unknown>
}

export function logSecurityEvent(event: SecurityAuditEvent): void {
    const entry = {
        type: 'SECURITY_AUDIT',
        timestamp: new Date().toISOString(),
        action: event.action,
        actorId: event.actorId ?? null,
        actorRole: event.actorRole ?? null,
        targetType: event.targetType ?? null,
        targetId: event.targetId ?? null,
        ...(event.metadata ? { metadata: sanitizeMetadata(event.metadata) } : {}),
    }
    console.info(JSON.stringify(entry))
}
