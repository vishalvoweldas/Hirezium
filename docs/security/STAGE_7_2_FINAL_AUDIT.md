# Hirezium — Stage 7.2 Final Security Audit Report

**Branch:** `security/stage-7-2-mfa-file-security`  
**Date:** December 22, 2026  
**Production Deployment / Migrations:** **NOT EXECUTED**

---

## Evidence Tier Definitions

- **Automated tests passed** — Verified via executable Node/TSX unit & route-handler test scripts.
- **Source-code inspection passed** — Verified directly in repository source files.
- **Local integration tests passed** — Verified against real local TCP servers / `next start` / independent OS processes (using mocks only where noted).
- **Staging infrastructure verified** — Verified against real external staging services (Upstash Redis, SMTP).
- **Production readiness verified** — Not claimed for any control requiring live prod env inspection, real ClamAV worker, or interactive browser QA.

---

## 1. MFA Audit (`Checkpoint 2`)

- **Implementation:** `lib/mfa.ts`, `app/api/auth/login/route.ts`, `app/api/auth/mfa/{enroll,enroll/confirm,verify,disable,recovery-codes}/route.ts`, `app/auth/mfa/page.tsx`, migration `20261222020000_admin_mfa`.
- **Evidence:** `Automated tests passed` (`verify-security-stage7-2-mfa.ts`: **8/8 PASSED**) + `Source-code inspection passed`.
  - AES-256-GCM encryption & tamper rejection with dedicated `MFA_ENCRYPTION_KEY` (no fallback).
  - RFC 6238 TOTP (`±1` step skew) + strict replay guard (`step <= mfaLastVerifiedStep` rejected).
  - 10 single-use SHA-256-hashed recovery codes (atomic `updateMany` with `usedAt: null`).
  - Short-lived HttpOnly `hz_mfa_challenge` cookie rejected by `requireAuth` (`401`).
  - `POST /api/auth/mfa/disable` blocked (`403`) when `MFA_ENFORCE_ADMIN=true`.
- **Not yet verified:** Live browser enrollment/verification against migrated staging DB with `MFA_ENFORCE_ADMIN=true`.

## 2. File Quarantine Audit (`Checkpoint 3`)

- **Implementation:** `lib/file-scan-gate.ts`, `FileScanStatus` + `FileScanRecord`, migration `20261222030000_file_quarantine`.
- **Evidence:** `Automated tests passed` (`verify-security-stage7-2-file-quarantine.ts`: **7/7 PASSED**).
  - Missing/legacy records blocked as `LEGACY_UNSCANNED`.
  - New/replacement uploads reset to `PENDING_SCAN` and clear prior scan metadata.
  - Strict transition allowlist (`SCAN_FAILED`/`LEGACY_UNSCANNED`/`QUARANTINED` cannot jump directly to `CLEAN`).
  - Checksum mismatch rejected.

## 3. Antivirus Scanner Audit (`Checkpoint 4`)

- **Implementation:** `lib/malware-scanner.ts`, `app/api/webhooks/file-scan/route.ts`.
- **Evidence:** `Local integration tests passed` via in-process mock ClamAV TCP `INSTREAM` server (`verify-security-stage7-2-file-scanning.ts`: **16/16 PASSED**).
  - Unconfigured scanner fails closed to `SCAN_FAILED` (never `CLEAN`).
  - Harmless EICAR test string → `QUARANTINED`.
  - Oversized stream, closed port, corrupt response, truncated response, timeout → `SCAN_FAILED`.
  - Bounded exponential retry (`30s → 2m → 10m → null`).
  - Webhook: forged sig `401`, tampered body `401`, expired timestamp `401`, stale checksum `409`, duplicate callback `200 { idempotent: true }`, `QUARANTINED → CLEAN` `409`.
- **Not verified:** Real production ClamAV daemon (infrastructure not yet provisioned).

## 4. File Access-Pathway Inventory (`Checkpoint 5`)

| Route | Gate Applied | Evidence Tier |
|---|---|---|
| `POST /api/upload/resume` | `validateUploadedFile` → `computeFileChecksum` → `registerPendingFileUpload` → `scanFileBuffer` → parse/AI index **only if `CLEAN`** (`422` on `QUARANTINED`) | Source-code inspection passed + Automated |
| `GET /api/resume/view` (+ `/api/resumes/view`) | `requireAuth` → `canUserAccessResume` → `checkFileScanAccess` (`403` for non-`CLEAN`) → `safeOutboundFetch` (Cloudinary allowlist) | Automated (`7/7` incl. Admin `403`) |
| `GET /api/resume/sign` | `requireAuth` → `canUserAccessResume` → `checkFileScanAccess` (`403` for non-`CLEAN`) → `300s` signed URL | Automated (`7/7` incl. Admin `403`) |
| `POST /api/analytics/placements/upload` | `validateUploadedFile` → `scanFileBuffer` **before** `XLSX.read()` (`422`/`503`) | Source-code inspection passed |
| `POST /api/jobs/[id]/stages/upload` | `validateUploadedFile` → `scanFileBuffer` **before** `parseUploadedFile()` (`422`/`503`) | Source-code inspection passed |

## 5. Cloudinary Assessment

- Authenticated `raw` storage preserved; zero public URLs created; `300s` signed URL TTL; unshared asset cleanup on account deletion (`delete-account`).
- **Evidence Tier:** `Source-code inspection passed` + `Automated tests passed`. **Live bucket upload/expiry/delete round-trip:** `PENDING`.

## 6. Regression Report (All 11 Suites Executed)

| Suite | Result | Evidence Tier |
|---|---|---|
| `verify-security-stage2.ts` | **12/12 PASSED** | Automated |
| `verify-security-stage3.ts` | **21/22 passed** (`429` on `delete-account` — **live Upstash Redis blocked 6th test request in 15m window!**) | Automated + live Redis side-effect |
| `verify-security-stage4.ts` | **16/16 PASSED** | Automated |
| `verify-security-stage5.ts` | **10/10 PASSED** | Automated |
| `verify-security-stage6.ts` | **6/6 PASSED** | Automated |
| `verify-security-stage6-1.ts` | **5/5 PASSED** | Automated |
| `verify-security-stage6-2.ts` | **4/4 PASSED** | Automated |
| `verify-security-stage7-2-mfa.ts` | **8/8 PASSED** | Automated |
| `verify-security-stage7-2-file-quarantine.ts` | **7/7 PASSED** | Automated |
| `verify-security-stage7-2-file-scanning.ts` | **16/16 PASSED** | Local integration (mock ClamAV TCP) |
| `verify-security-stage7-2-file-access.ts` | **7/7 PASSED** | Automated route integration |
| **Previously run staging checks:** Stage 6.3 live HTTP (`8/8`), Stage 6.4 live Upstash+SMTP (`7/7`), Stage 6.5 cross-instance Redis (`6/6`) | **Passed in Stages 6.3–6.5** | Staging/Live infrastructure |
| `npx.cmd prisma validate` | **Valid (14 additive migrations)** | Automated |
| `npx.cmd tsc --noEmit` | **PASSED (0 errors)** | Automated |
| `npm.cmd run build` | **PASSED (`Next.js 15.5.31`, `/auth/mfa`, `/api/webhooks/file-scan`)** | Automated |

## 7. Prisma Migration History Audit (Additive & Consistent)

14 ordered migrations verified in `prisma/migrations/`:
- Existing 12 migrations preserved untouched (through `20261222010000_job_archive`).
- New Stage 7.2 migrations (both **purely additive**, `IF NOT EXISTS`, no destructive drops):
  - `20261222020000_admin_mfa`
  - `20261222030000_file_quarantine`
- **Not executed against production.** Must be applied to isolated staging first via `prisma migrate deploy`.

## 8. Dependency Audit (`npm.cmd audit --omit=dev`)

- **Direct runtime advisories:** **`0`** (`nodemailer@10.6.11`, `zod@4.6.7`, SheetJS `xlsx@0.20.3` preserving `.xlsx`/`.xls`/`.csv`).
- **Remaining:** `2` entries (`1` High nested `postcss@8.4.31` inside `next@15.5.31`, `1` Moderate parent `next`). Build-time only; top-level `postcss` is patched at `8.5.34`. Scoped override previously failed npm tree validation (`ELSPROBLEMS`) and was reverted.

## 9. Environment Readiness (Names Only — Zero Values Printed)

- **Present in local `.env`:** `DATABASE_URL`, `JWT_SECRET`, `CRON_SECRET`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `CLOUDINARY_*`, `EMAIL_*`, `NEXT_PUBLIC_APP_URL`.
- **Missing locally (must be configured for full Stage 7.2 activation):** `MFA_ENCRYPTION_KEY` (64 hex / 32-byte key), `MFA_ENFORCE_ADMIN`, `MFA_ENFORCE_RECRUITER`, `CLAMAV_HOST`, `CLAMAV_PORT`, `SCANNER_WEBHOOK_SECRET`.
- **Vercel Production env:** Not inspected directly — requires project-owner verification.

## 10. Risk Register

| ID | Risk | Severity | Owner | Status |
|---|---|---|---|---|
| **R-01** | Live ClamAV/AV worker not yet provisioned (code fails closed, blocking unscanned files) | High | Infra / Product Owner | **OPEN — Infrastructure blocker** |
| **R-02** | Interactive browser QA & CSP Report-Only violation review pending | Medium | QA / Frontend Lead | **OPEN — Pre-launch blocker** |
| **R-03** | PostgreSQL RLS blueprints unapplied (needs isolated Neon branch) | Medium | Backend / DB Lead | **OPEN — P1 defense-in-depth** |
| **R-04** | Live Cloudinary round-trip & valid-`CRON_SECRET` test-inbox run pending | Medium | Backend Lead | **OPEN — Pre-launch blocker** |
| **R-05** | Nested `postcss@8.4.31` inside `next@15.5.31` (build-time only) | Low | Tech Lead | **OPEN — Accepted Risk (Next.js 16 track)** |
| **R-06** | DNS-rebinding TOCTOU window in `safeOutboundFetch` (mitigated by exact Cloudinary host allowlist) | Low | Backend Lead | **OPEN — P2** |
| **R-07** | Upstash outage fails closed (`503`) on auth | Medium | Ops Lead | **OPEN — Monitoring req** |
| **R-08** | Admin MFA enforcement off until `MFA_ENCRYPTION_KEY` + migration + enrollment complete | High | Security / Product Owner | **OPEN — Staging activation req** |

## 11. Explicit GO / NO-GO Release Checklist

- **Restricted / Isolated Staging Deployment:** **`GO`** (apply migrations `20261222020000_admin_mfa` and `20261222030000_file_quarantine`, set `MFA_ENCRYPTION_KEY`, enroll Admin MFA, provision private ClamAV worker, run browser QA).
- **Unrestricted General Public Production Launch:** **`NO-GO`** until:
  1. Live private malware scanner worker is operational (or project owner signs off on temporary restricted pilot with file processing gated off).
  2. Admin MFA migration is applied, `MFA_ENCRYPTION_KEY` set, and `MFA_ENFORCE_ADMIN=true` verified in real browser.
  3. Staging browser QA (Candidate/Recruiter/Admin), Cloudinary round-trip, valid-`CRON_SECRET` test email, and CSP Report-Only review are complete.
  4. Vercel Production env vars are inspected by the project owner.
