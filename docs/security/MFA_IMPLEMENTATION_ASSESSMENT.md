# Hirezium — MFA Implementation Assessment

**Status:** **NOT IMPLEMENTED** *(Confirmed by repo-wide search across `app/`, `lib/`, `components/`, `prisma/`: `0` hits for `totp`, `mfa`, `two-factor`, `2fa`, `otplib`, `speakeasy`, or `recoveryCode`.)*  
**Release Impact:** **P0 Release Gate (R-08)** — Admin accounts currently rely on password-only authentication (protected by 15-char policy, bcrypt, distributed Upstash rate limiting, HttpOnly cookie, CSRF double-submit, and `tokenVersion` revocation).

## Recommended Target Policy

| Role | MFA Requirement |
|---|---|
| `ADMIN` | **Mandatory TOTP MFA** before unrestricted production launch |
| `RECRUITER` | **Mandatory TOTP MFA** before broader production rollout |
| `CANDIDATE` | Optional initially (extensible schema) |

## Required Architecture (Do Not Rush Without Approval)

1. **Prisma schema migration (additive, backward-compatible):**
   - `User.mfaEnabled Boolean @default(false)`
   - `User.mfaSecretEncrypted String?` (AES-256-GCM encrypted with server-only `MFA_ENCRYPTION_KEY`, never stored in plaintext or JWTs)
   - `User.mfaRecoveryCodeHashes String[] @default([])` (bcrypt/SHA-256 single-use hashes)
   - `User.mfaEnrolledAt DateTime?`
   - `User.mfaLastUsedStep Int?` (prevents TOTP replay within the same 30s window)
2. **Short-lived MFA challenge flow (cookie-only):**
   - When `user.mfaEnabled === true` (or `role === 'ADMIN'` without enrollment), `POST /api/auth/login` must **NOT** set the full `token` cookie.
   - Instead, issue a short-lived (5-minute) HttpOnly `hz_mfa_challenge` JWT with `purpose: 'MFA_CHALLENGE'` (rejected by `requireAuth`!).
   - `POST /api/auth/mfa/verify` validates TOTP (or single-use recovery code), rate-limited via Upstash (`5 / 15m`), checks `mfaLastUsedStep` replay guard, clears `hz_mfa_challenge`, and only then sets the full HttpOnly `token` + `hz_csrf` cookies.
3. **Enrollment & Disablement:**
   - `POST /api/auth/mfa/enroll` generates secret + `otpauth://` URI; requires confirming a valid 6-digit code before setting `mfaEnabled = true`.
   - `POST /api/auth/mfa/disable` requires current password **and** valid TOTP/recovery code; logs `MFA_DISABLED` and increments `tokenVersion`.
4. **Audit Logging:** Log `MFA_ENROLLED`, `MFA_VERIFY_SUCCESS`, `MFA_VERIFY_FAILED`, `MFA_RECOVERY_USED`, `MFA_DISABLED` via `lib/audit-log.ts` (never log secrets or codes).
5. **Required Bypass Tests Before Sign-Off:**
   - Admin login without completing MFA → cannot access any `/api/admin/*` route (`401`).
   - Submitting `hz_mfa_challenge` cookie to protected APIs → `401`.
   - Expired MFA challenge → `401`.
   - Reused TOTP code within same 30s step → `401`.
   - Reused consumed recovery code → `401`.
   - Excessive failed TOTP attempts → `429`.
   - Disable MFA without reauthentication → `400`/`403`.
