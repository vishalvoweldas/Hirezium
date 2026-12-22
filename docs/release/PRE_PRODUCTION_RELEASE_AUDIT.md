# Hirezium — Pre-Production Release Readiness Audit

**Date:** December 22, 2026  
**Repository:** `c:\Hirezium`  
**Git Push / Commit / Vercel Deploy / Production Migrations / Prod Env Changes:** **NONE EXECUTED**

---

## 1. Executive Summary & Explicit Release Decision

| Gate | Decision | Rationale |
| :--- | :--- | :--- |
| **Isolated Staging Deployment** | **`GO`** | TypeScript, Prisma validation, ESLint, production build, and all **11/11 security regression suites (114/114 assertions)** passed cleanly. Zero secrets leaked or tracked in Git. |
| **Unrestricted Public Production Launch** | **`NO-GO`** | Blocked until open owner/infrastructure gates are resolved: live private ClamAV worker (**R-01**), staging migration + Admin MFA enrollment (**R-08**), manual browser QA + CSP `Report-Only` review (**R-02**), live Cloudinary + cron test-inbox round-trip (**R-04**), Neon RLS rehearsal (**R-03**), and **Vercel Hobby commercial-use compliance**. |

---

## 2. Repository Cleanup & Files Changed

### Files Created
- [docs/README.md](../README.md) — Central documentation index organizing all Stage 7.1, Stage 7.2, and zero-cost infrastructure reports while preserving historical audit evidence.
- [docs/release/PRE_PRODUCTION_RELEASE_AUDIT.md](./PRE_PRODUCTION_RELEASE_AUDIT.md) — This pre-production release audit report.

### Files Modified (This Cleanup Pass)
- [README.md](../../README.md) — Completely rewritten to reflect the actual Hirezium architecture, installed `package.json` versions, deterministic local TypeScript AI candidate intelligence (no paid LLM APIs), security posture, zero-cost infrastructure, `0 3 * * *` cron schedule with 24h retry delay trade-off, deployment checklist, and Vercel Hobby commercial-use restriction.
- [.env.example](../../.env.example) — Rebuilt strictly from actual codebase `process.env` / `lib/env.ts` / `lib/limits.ts` usage. Removed unused `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`; added previously undocumented `ALLOWED_ORIGINS`, `TRACKING_SECRET`, `RATE_LIMIT_ALLOW_MEMORY_FALLBACK`, optional `lib/limits.ts` tuning vars, and local-only seed/test vars. Added cryptographic generation instructions and fail-closed scanner notes.
- [.gitignore](../../.gitignore) — Added `.env.development`, `.env.staging`, `.env.production`, `.env.test`, and `*.key` ignore patterns.

### Files Deleted
- **None.** No historical security audits, risk registers, migrations, or source files were deleted.
- Note: `SETUP_GUIDE.md` and `STAGE_UPLOAD_GUIDE.md` remain referenced and preserved at root.

### Non-Blocking Cleanup Candidates (Left Untouched for Owner Review)
To avoid modifying `package-lock.json` unnecessarily, the following were **not** removed during this pass:
- **Potentially unused runtime dependencies:** `@radix-ui/react-avatar`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-toast`, `multer`, `swr` (note: `react-dom` appeared in static regex check only because Next.js imports it implicitly — **do not remove** `react-dom`).
- **Thin duplicate Prisma helper:** `lib/db.ts` (15 lines, unreferenced; application uses `lib/prisma.ts`).
- **Cron batch limit wiring:** `app/api/cron/process-email-queue/route.ts` currently hardcodes `DEFAULT_BATCH_LIMIT = 20` rather than reading `FREE_TIER_LIMITS.maxCronBatchSize()` from `lib/limits.ts`.

---

## 3. Environment Variable Inventory

Complete scan across all application, middleware, script, and Prisma files:

- **Core Required (Server-Only):** `DATABASE_URL`, `JWT_SECRET`, `CRON_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_SECURE`, `EMAIL_USER`, `EMAIL_PASSWORD`, `EMAIL_FROM`.
- **Core Required (Public):** `NEXT_PUBLIC_APP_URL`.
- **Security & Auth (Server-Only):** `ALLOWED_ORIGINS`, `TRACKING_SECRET` (recommended), `MFA_ENCRYPTION_KEY` (required for MFA), `MFA_ENFORCE_ADMIN`, `MFA_ENFORCE_RECRUITER`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `RATE_LIMIT_ALLOW_MEMORY_FALLBACK`.
- **Email Optional (Server-Only):** `EMAIL_REPLY_TO`, `ADMIN_NOTIFICATION_EMAIL`.
- **Malware Scanner (Server-Only, Optional / Fail-Closed):** `CLAMAV_HOST`, `CLAMAV_PORT`, `SCANNER_WEBHOOK_SECRET`.
- **Free-Tier Limit Overrides (`lib/limits.ts`, Optional):** `MAX_RESUME_UPLOAD_MB`, `MAX_PLACEMENT_UPLOAD_MB`, `MAX_STAGE_UPLOAD_MB`, `MAX_EXTERNAL_IMPORT_ROWS`, `MAX_DAILY_EMAILS`, `CRON_EMAIL_BATCH_LIMIT`, `LIMIT_WARN_THRESHOLD_PCT`, `MAX_MATCHING_CANDIDATES`.
- **Local Scripts Only (Never Production):** `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `TEST_BASE_URL`.
- **Unused / Removed from `.env.example`:** `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` (zero references in source). `DIRECT_URL` is not used in `prisma/schema.prisma`.

**Secret Scan Result:** **0 hardcoded secret pattern hits** across scanned repository files (excluding gitignored `.env`). Only `.env.example` is tracked among `.env*` files.

---

## 4. Configuration & Git Hygiene

| File / Check | Status | Notes |
| :--- | :--- | :--- |
| `vercel.json` | Verified | `buildCommand: "prisma generate && next build"`, `installCommand: "npm install"`, cron `/api/cron/process-email-queue` at **`0 3 * * *`** (03:00 UTC / 08:30 IST). |
| `next.config.js` | Verified | Security headers configured (`nosniff`, `SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `HSTS` without preload, `CSP-Report-Only`), `poweredByHeader: false`, `productionBrowserSourceMaps: false`, strict TS/ESLint during builds. |
| `middleware.ts` | Verified | Enforces Origin/Referer, double-submit CSRF, strict CORS allowlist, and `Cache-Control: no-store` on `/api/:path*`. |
| `instrumentation.ts` | Verified | Runs `validateServerEnvironment()` once on Node startup without logging secret values. |
| `app/api/debug/route.ts` | Verified | Returns `404` when `NODE_ENV === 'production'` and is wrapped in `requireRole([UserRole.ADMIN])`. |
| `prisma/migrations/` | Verified | 14 ordered migrations present, including `20261222020000_admin_mfa` and `20261222030000_file_quarantine`. |
| `prisma/rls/` | Verified | `001_rls_policies.sql` and `002_least_privilege_roles.sql` preserved (not yet applied). |
| `package-lock.json` | Untouched | Preserved without blind regeneration or dependency upgrades. |

---

## 5. Verification Suite Results

| Check | Result | Notes |
| :--- | :--- | :--- |
| `npx.cmd tsc --noEmit` | **PASS** | Exit code `0`, zero type errors. |
| `npx.cmd prisma validate` | **PASS** | Exit code `0`, schema valid. |
| `npm.cmd run lint` | **PASS** | Exit code `0`, warnings only (`@next/next/no-img-element` and `react-hooks/exhaustive-deps`). |
| `npm.cmd run build` | **PASS** | Exit code `0`, compiled in `11.6s`, middleware `35.2 kB`, zero errors. |
| `scripts/verify-security-stage2.ts` | **PASS (12/12)** | Auth, ownership, debug route, JWT secret hardening. |
| `scripts/verify-security-stage3.ts` | **PASS (23/23)** | Auth/authz integration, `delete-account`, `CRON_SECRET` `401` rejections. |
| `scripts/verify-security-stage4.ts` | **PASS (16/16)** | Upload validation, SSRF guard, Upstash `/multi-exec`. |
| `scripts/verify-security-stage5.ts` | **PASS (10/10)** | Audit redaction, `300s` signed URL TTL, cleanup, RLS blueprints. |
| `scripts/verify-security-stage6.ts` | **PASS (6/6)** | Seed prod refusal, headers, env validator, Nodemailer `raw:` check. |
| `scripts/verify-security-stage6-1.ts` | **PASS (5/5)** | Zod 4 compatibility, `email-health`, root `postcss` patched. |
| `scripts/verify-security-stage6-2.ts` | **PASS (4/4)** | Production fail-closed rate limiter, `instrumentation.ts`, `xlsx@0.20.3`. |
| `scripts/verify-security-stage7-2-mfa.ts` | **PASS (8/8)** | TOTP, AES-256-GCM, recovery codes, challenge cookie isolation, disable block. |
| `scripts/verify-security-stage7-2-file-quarantine.ts` | **PASS (7/7)** | `PENDING_SCAN`, checksum enforcement, strict transition allowlist. |
| `scripts/verify-security-stage7-2-file-scanning.ts` | **PASS (16/16)** | Fail-closed unconfigured scanner, mock ClamAV TCP `INSTREAM`, EICAR, HMAC webhook. *(Executed with local TCP loopback enabled.)* |
| `scripts/verify-security-stage7-2-file-access.ts` | **PASS (7/7)** | Integrated route gate (`403` for non-`CLEAN` incl. Admin), ownership checks. |
| **Security Regression Total** | **11/11 suites — 114/114 assertions PASSED** | Matches established baseline. |

> **Honesty Note:** Verification above ran locally (with mock ClamAV TCP server for Stage 7.2 Checkpoint 4). Live production integrations (live production Vercel env vars, real ClamAV worker, staging Cloudinary round-trip, real browser QA, and Neon RLS rehearsal) were **not** claimed as verified.

---

## 6. Remaining Risks & Compliance Considerations

| ID | Risk / Issue | Severity | Status | Action Required |
| :--- | :--- | :--- | :--- | :--- |
| **R-01** | No live private ClamAV worker provisioned | High | **BLOCKED** | Provision external ClamAV daemon (`CLAMAV_HOST`, `CLAMAV_PORT`, `SCANNER_WEBHOOK_SECRET`) before enabling public file downloads/parsing. Runtime currently fails closed. |
| **R-02** | Manual browser QA & CSP `Report-Only` review pending | Medium | **PENDING** | Complete desktop + mobile QA across Candidate, Recruiter, and Admin; review CSP violations before enforcing. |
| **R-03** | Neon RLS rehearsal incomplete | Medium | **BLOCKED** | Test `prisma/rls/001` & `002` on an isolated Neon branch using a `NOBYPASSRLS` role. |
| **R-04** | Staging Cloudinary & cron test-inbox round-trip pending | Medium | **PENDING** | Perform 1 staging upload/300s-expiry/delete cycle + 1 authorized `CRON_SECRET` test-inbox email run. |
| **R-05** | Nested `postcss@8.4.31` inside `next@15.5.31` | Low (build-time) | **OPEN — ACCEPTED** | Root `postcss` is patched (`8.5.34`); nested copy addressed during future Next.js 16 migration. |
| **R-08** | Staging migration sequence (`20261222020000`, `20261222030000`) | Medium | **PENDING** | Apply ordered migrations via `prisma migrate deploy` on isolated staging DB, configure 32-byte `MFA_ENCRYPTION_KEY`, enroll Admin MFA, then set `MFA_ENFORCE_ADMIN=true`. |
| **COMP-01** | **Vercel Hobby commercial-use restriction** | Legal / Hosting | **OWNER-ACCEPTED PLATFORM COMPLIANCE RISK — UNRESOLVED** | Owner explicitly chose to retain Vercel Hobby (no Pro upgrade, no hosting migration). Not fixed, resolved, or compliant under Vercel Terms of Service. |
| **OPS-01** | Daily cron (`0 3 * * *`) max 24h retry delay | Low (operational) | **ACCEPTED** | Transient failed emails not retried inline or manually via Admin wait up to 24 hours for the next daily run. |

---

## 7. Production Deployment Prerequisites

1. Owner review of the working tree diff and explicit approval before any Git commit/push.
2. Staging/pre-push DB migration rehearsal + `prisma migrate deploy` for all 14 migrations + Admin MFA enrollment (**R-08**).
3. Live ClamAV worker provisioning and EICAR/clean verification (**R-01** — deferred for this release).
4. Staging/post-deploy Cloudinary round-trip + valid-`CRON_SECRET` test-inbox run (**R-04**).
5. Manual browser QA + CSP `Report-Only` review (**R-02**).
6. Independent owner audit of Vercel production environment variables (unique secrets, no secrets in `NEXT_PUBLIC_*`).

> **Hosting Compliance Note (`COMP-01`):** Retaining Vercel Hobby is an **OWNER-ACCEPTED PLATFORM COMPLIANCE RISK — UNRESOLVED** (not resolved or compliant). Upgrade/migration is not listed as a release action item per explicit owner decision.
