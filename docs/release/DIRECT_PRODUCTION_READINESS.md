# Hirezium — Direct-to-Production Release Readiness Assessment

**Date:** December 22, 2026  
**Deployment Model:** Local verification → Git push to `main` → Automatic Vercel Production Deployment (**no staging deployment**)  
**Current Branch:** `security/stage-7-2-mfa-file-security` (HEAD: `16b89a9`, remote `origin` tracks `origin/main`)  
**Actions NOT Executed:** No commit, no push, no Vercel deploy, no production migration, no production env changes.

---

## Executive Decisions

| Decision | Verdict | Rationale |
| :--- | :---: | :--- |
| **A. Git Push & Automatic Production Deployment** | **`NO-GO`** | Cannot safely push to `main` yet because (1) **new code queries columns from unapplied migrations** (`User.tokenVersion`, `User.mfaEnabled`, `FileScanRecord`), which will break login and auth immediately if Vercel deploys before DB migrations run; (2) **Vercel Production env vars** have not been independently verified by the owner; (3) **no live ClamAV scanner** exists (**deferred via `MALWARE_SCANNING_ENABLED="false"`**); and (4) **manual browser QA** has not been completed. *(Note: **COMP-01** — Vercel Hobby commercial-use restriction — is retained as **OWNER-ACCEPTED PLATFORM COMPLIANCE RISK — UNRESOLVED**, not resolved or compliant.)* |
| **B. Full Commercial Production Readiness** | **`NO-GO`** | Blocked by **R-01** (live ClamAV worker — deferred), **R-02** (browser QA + CSP review), **R-03** (RLS rehearsal), **R-04** (live Cloudinary + cron test-inbox round-trip), and **R-08** (DB migrations + Admin MFA enrollment + `MFA_ENFORCE_ADMIN=true`). **COMP-01** remains preserved as **OWNER-ACCEPTED PLATFORM COMPLIANCE RISK — UNRESOLVED**. |

---

## 1. Passing Baseline Preserved

| Check | Status | Evidence |
| :--- | :---: | :--- |
| `npx.cmd tsc --noEmit` | **PASS** | Exit `0`, zero type errors |
| `npx.cmd prisma validate` | **PASS** | Exit `0`, schema valid |
| `npm.cmd run lint` | **PASS** | Exit `0`, warnings only (`no-img-element`, `exhaustive-deps`) |
| `npm.cmd run build` | **PASS** | Exit `0`, compiled in `14.2s`, Middleware `35.2 kB` |
| 11 Security Regression Suites | **PASS** | **11/11 suites — 114/114 assertions** (Stage 7.2 scanner `16/16` via local mock TCP) |
| 11 Application Verification Scripts | **PASS** | **11/11 scripts exit `0`** (incl. `TEST-01` fixed in `scripts/verify-email-and-auth.ts`) |

---

## 2. Production Environment Variable Checklist (Vercel Production)

> **Important:** Vercel Production environment variables are **not visible** from this local workspace. Local `.env` key presence (no values printed) is shown for reference only.

| Variable | Required in Prod | Scope | Local `.env` | Vercel Prod Status | Unresolved Requirement / Risk |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `DATABASE_URL` | Yes | Server-only | `SET` (Neon pooler) | **NOT VERIFIED** | Confirm Neon `-pooler` URL with `?sslmode=require` in Vercel Prod. |
| `NEXT_PUBLIC_APP_URL` | Yes | Public | `SET` | **NOT VERIFIED** | Must be canonical `https://` production URL (no trailing slash). |
| `JWT_SECRET` | Yes | Server-only | `SET (len>=32)` | **NOT VERIFIED** | Must be unique 32+ char secret; rotating invalidates active sessions. |
| `CRON_SECRET` | Yes | Server-only | `SET (len>=32)` | **NOT VERIFIED** | Must be unique 32+ char secret; Vercel Cron sends `Authorization: Bearer <CRON_SECRET>`. |
| `MFA_ENCRYPTION_KEY` | For MFA | Server-only | `SET (valid 32B)` | **NOT VERIFIED** | Dedicated 32-byte key (64 hex or 32-byte base64). **MUST be set before `MFA_ENFORCE_ADMIN=true` or Admin lockout occurs.** |
| `MFA_ENFORCE_ADMIN` | Rollout flag | Server-only | `SET (false)` | **NOT VERIFIED** | Keep `false` on initial deploy → enroll Admin MFA + save recovery codes → verify login → flip to `true`. |
| `MFA_ENFORCE_RECRUITER` | Optional | Server-only | `SET (false)` | **NOT VERIFIED** | Keep `false` until recruiters are prepared to enroll. |
| `UPSTASH_REDIS_REST_URL` | Strongly rec. | Server-only | `SET` | **NOT VERIFIED** | Without Redis in prod, auth rate limiting fails closed (`503`) unless `RATE_LIMIT_ALLOW_MEMORY_FALLBACK=true`. |
| `UPSTASH_REDIS_REST_TOKEN` | Strongly rec. | Server-only | `SET` | **NOT VERIFIED** | Must match production Upstash database. |
| `CLOUDINARY_CLOUD_NAME` | Yes | Server-only | `SET` | **NOT VERIFIED** | Server-only; remove unused `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` from local/prod if present. |
| `CLOUDINARY_API_KEY` | Yes | Server-only | `SET` | **NOT VERIFIED** | Server-only. |
| `CLOUDINARY_API_SECRET` | Yes | Server-only | `SET` | **NOT VERIFIED** | Server-only. |
| `EMAIL_HOST` / `PORT` / `SECURE` | Yes | Server-only | `SET` | **NOT VERIFIED** | Confirm SMTP credentials & app password in Vercel Prod. |
| `EMAIL_USER` / `EMAIL_PASSWORD` | Yes | Server-only | `SET` | **NOT VERIFIED** | Watch Gmail daily cap (~500/day personal Gmail). |
| `EMAIL_FROM` / `EMAIL_REPLY_TO` | Yes / Opt | Server-only | `SET` | **NOT VERIFIED** | Verify sender matches authenticated SMTP account. |
| `ADMIN_NOTIFICATION_EMAIL` | Optional | Server-only | `SET` | **NOT VERIFIED** | Confirm active monitored mailbox. |
| `ALLOWED_ORIGINS` | Optional | Server-only | Absent | **NOT VERIFIED** | Set only if extra explicit origins beyond `NEXT_PUBLIC_APP_URL` (apex/`www` auto-allowed) are needed. |
| `TRACKING_SECRET` | Recommended | Server-only | Absent | **NOT VERIFIED** | Add dedicated 32+ char HMAC secret for email tracking/unsubscribe tokens. |
| `CLAMAV_HOST` / `CLAMAV_PORT` | For uploads | Server-only | `EMPTY` / `SET` | **BLOCKED** | No live private ClamAV daemon provisioned. Fail-closed behaviour preserved. |
| `SCANNER_WEBHOOK_SECRET` | With scanner | Server-only | `EMPTY` | **BLOCKED** | Provision dedicated secret when ClamAV worker is deployed. |

### Impact of Unavailable ClamAV (Fail-Closed Behaviour Preserved)
While `CLAMAV_HOST` is empty, uploads are **never** auto-marked `CLEAN`. Affected routes:
- `POST /api/upload/resume` — Registers `FileScanRecord` as `PENDING_SCAN` → scan fails closed to `SCAN_FAILED`; parsing & AI indexing **do not run**.
- `GET /api/resume/view` & `/api/resumes/view` — Returns **`403`** for all non-`CLEAN` files (including Admin).
- `GET /api/resume/sign` — Returns **`403`** for all non-`CLEAN` files (including Admin).
- `POST /api/analytics/placements/upload` — Fails closed before `XLSX.read()`.
- `POST /api/jobs/[id]/stages/upload` — Fails closed before `parseUploadedFile()`.

> **Can deployment proceed with these disabled?** Only if the owner explicitly accepts that resume downloads/previews, resume parsing/AI indexing, placement Excel uploads, and stage Excel uploads are **non-functional** until a real ClamAV worker is provisioned.

---

## 3. Database Migration Safety Audit (All 14 Migrations)

Read-only status check (`npx.cmd prisma migrate status`) could not reach Neon from the sandbox (`P1001`, no network). Owner must run `npx prisma migrate status` against production **read-only** from a networked terminal before any push.

| # | Migration | SQL Profile | Risk / Compatibility |
| ---: | :--- | :--- | :--- |
| 1 | `20260124081227_add_multi_stage_workflow` | Unique index, additive tables/cols | Historical (likely already applied on prod — verify!) |
| 2 | `20260124102106_add_job_deadline` | `ADDITIVE_SAFE` | Historical |
| 3 | `20260124170814_add_placement_analytics` | **`DROP_COLUMN` (`CandidateProfile.fullName`)**, adds `firstName`/`lastName` | **Destructive if not already applied.** Verify via `prisma migrate status`. |
| 4 | `20260125064137_add_reset_password_fields` | Unique index | Historical |
| 5 | `20260126135847_add_resume_public_id` | `ADDITIVE_SAFE` | Historical |
| 6 | `20261219000000_production_audit_and_structured_profile` | All `ADD COLUMN ... NOT NULL` have explicit `DEFAULT` (`tokenVersion DEFAULT 0`, booleans, `sendCount DEFAULT 1`) | **CRITICAL code dep:** New `lib/middleware.ts` selects `User.tokenVersion` on **every** authenticated API call. |
| 7 | `20261221000000_external_candidate_database` | New tables + unique indexes | Additive |
| 8 | `20261221010000_intelligence_phases_complete` | All `ADD COLUMN ... NOT NULL` have explicit `DEFAULT` | Additive |
| 9 | `20261221020000_unified_matching_intelligence` | `ADDITIVE_SAFE` | Additive |
| 10 | `20261221030000_matching_hardening_feedback` | New table + unique index | Additive |
| 11 | `20261222000000_cta_click_tracking` | `ADDITIVE_SAFE` | Additive |
| 12 | `20261222010000_job_archive` | `ADDITIVE_SAFE` | Additive |
| 13 | `20261222020000_admin_mfa` | `ADD COLUMN ... NOT NULL DEFAULT false` (`mfaEnabled`) + `MfaRecoveryCode` & `MfaChallenge` tables | **CRITICAL code dep:** `POST /api/auth/login` reads `User.mfaEnabled`. |
| 14 | `20261222030000_file_quarantine` | `FileScanStatus` enum + `FileScanRecord` table | **CRITICAL code dep:** All upload/resume/stage/placement routes query `FileScanRecord`. |

### Safe Direct-to-Production Migration Order
1. **Create a Neon branch/snapshot backup** (and optionally `pg_dump`) of production DB **before** any migration.
2. Run `npx prisma migrate status` (read-only) to confirm which of migrations 1–14 are already applied — especially verifying #3 (`DROP_COLUMN`) is already applied.
3. Apply pending additive migrations (6–14) via `npx prisma migrate deploy` **immediately before** pushing `main` (old code ignores new additive columns/tables, while new code requires them).
4. **Do NOT apply** `prisma/rls/001_rls_policies.sql` or `002_least_privilege_roles.sql` in production yet (**R-03** — must be rehearsed on an isolated Neon branch with `NOBYPASSRLS` first).
5. **Restore procedure:** If a migration fails or new code misbehaves, rollback Vercel deployment to previous commit; restore Neon from pre-migration branch/snapshot if data integrity is affected.

---

## 4. Authentication, Authorization & MFA Lockout Audit

| Control | Status | Evidence / Notes |
| :--- | :---: | :--- |
| RBAC (`ADMIN`, `RECRUITER`, `CANDIDATE`) | **PASS** | `requireRole` / `requireAuth` verified across all 11 security suites |
| JWT & `tokenVersion` revocation | **PASS** | HS256 pinned, no prod fallback secret, `tokenVersion` checked in DB on every request |
| MFA lockout prevention | **PASS (with rule)** | Keep `MFA_ENFORCE_ADMIN=false` until `MFA_ENCRYPTION_KEY` (valid 32B) is confirmed in Vercel Prod and existing admin completes enrollment + saves all 10 recovery codes. **Flipping `MFA_ENFORCE_ADMIN=true` without `MFA_ENCRYPTION_KEY` WILL lock out admins.** |
| CSRF & CORS (`middleware.ts`, `lib/csrf.ts`) | **PASS** | Strict Origin/Referer, double-submit CSRF, no wildcard CORS, `Cache-Control: no-store` |
| IDOR / File Authorization | **PASS** | Ownership checks independent of scan gate (`7/7` in `stage7-2-file-access.ts`) |
| Rate Limiting (`lib/rate-limit.ts`) | **PASS** | Upstash `/multi-exec` + fail-closed in prod if unconfigured |
| Webhook Signature Verification | **PASS** | HMAC-SHA256 raw body, ±5m tolerance, checksum binding, idempotency (`16/16`) |
| Debug Endpoint | **PASS** | `ADMIN`-gated and `404` when `NODE_ENV === 'production'` |

---

## 5. Live Integration Verification Checklist (All `NOT VERIFIED` Live)

Use **test accounts, test assets, and test email inboxes only** (never real candidate data):

| Integration | Status | Verification Procedure |
| :--- | :---: | :--- |
| **Database & Pooling** | **NOT VERIFIED** | Run `npx prisma migrate status` from networked terminal; confirm `-pooler` URL. |
| **Cloudinary Upload/Expiry/Delete** | **NOT VERIFIED** | Upload 1 test PDF, confirm authenticated `raw` asset, verify `300s` signed URL expiry, delete test account to confirm unshared cleanup. |
| **SMTP & Cron Queue** | **NOT VERIFIED** | Test `401` on missing/wrong `CRON_SECRET`; send 1 authorized `Bearer <CRON_SECRET>` call with 1 test-inbox queued email; confirm delivery and lock recovery. |
| **ClamAV Scanner & Webhook** | **BLOCKED** | Not provisioned (`CLAMAV_HOST` / `SCANNER_WEBHOOK_SECRET` empty). Once deployed, run EICAR quarantine + clean-file scan + signed callback test. |

---

## 6. Browser Acceptance Checklist

**Status:** **`NOT VERIFIED`** (no interactive browser session executed in this environment).  
Before pushing, run `npm run build && npm run start` locally and manually verify desktop + mobile viewports across:
- [ ] Registration, login, logout, forgot/reset password
- [ ] Candidate dashboard (`/candidate/*`: home, jobs, applied, saved, profile, settings)
- [ ] Recruiter dashboard (`/dashboard/recruiter/*`: job CRUD, applicants, stage upload, email, analytics)
- [ ] Admin dashboard (`/dashboard/admin/*`: recruiters, jobs, candidates, external candidates, intelligence, email logs)
- [ ] MFA enrollment, verification, recovery-code login (`/auth/mfa`)
- [ ] Resume upload & fail-closed `403` access behaviour
- [ ] Responsive navigation & mobile layouts
- [ ] Browser DevTools console: zero runtime errors + review `Content-Security-Policy-Report-Only` violations

---

## 7. Vercel Production Deployment Checks

| Item | Status | Notes |
| :--- | :---: | :--- |
| **Production Branch** | **NOT VERIFIED** | Local branch is `security/stage-7-2-mfa-file-security`; `origin/main` is default. Verify which branch Vercel Production tracks before merging/pushing. |
| **Vercel Project / Repo Link** | **NOT VERIFIED** | Confirm in Vercel dashboard (`vishalvoweldas/Hirezium`). |
| **Build Settings** | **PASS (repo)** | `vercel.json`: `prisma generate && next build`, `npm install`. |
| **Cron Schedule** | **PASS (repo)** | `/api/cron/process-email-queue` at **`0 3 * * *`** (03:00 UTC / 08:30 IST; max 24h automatic retry delay). |
| **Hosting Plan Compliance (`COMP-01`)** | **OWNER-ACCEPTED PLATFORM COMPLIANCE RISK — UNRESOLVED** | Owner explicitly chose to retain the existing **Vercel Hobby** plan (no Pro upgrade, no hosting migration). Vercel Hobby remains strictly non-commercial under Vercel's Terms of Service; this finding is **not** fixed, resolved, or compliant. |
| **Rollback Procedure** | **DOCUMENTED** | Vercel instant rollback to prior deployment + Neon pre-migration snapshot/branch restore. |
| **Pre-Migration DB Backup** | **NOT VERIFIED** | Owner must take Neon branch/snapshot backup immediately before `prisma migrate deploy`. |

---

## 8. Mandatory Checklist Before First Production Push (`main`)

1. **Audit Vercel Production Env Vars:** Confirm every required server-only key in Section 2 (especially unique `JWT_SECRET`, `CRON_SECRET`, valid 32B `MFA_ENCRYPTION_KEY`, Upstash, Cloudinary, SMTP, `NEXT_PUBLIC_APP_URL`), explicitly set `MALWARE_SCANNING_ENABLED="false"`, and keep `MFA_ENFORCE_ADMIN=false` initially.
2. **Backup & Inspect Production DB:** Take a Neon backup/snapshot; run `npx prisma migrate status` (verify migration #3 `DROP_COLUMN` is already applied).
3. **Apply Pending Migrations Before Push:** Run `npx prisma migrate deploy` for pending additive migrations (`6–14`) immediately before merging/pushing to `main`.
4. **Complete Local Browser QA:** Verify all flows in Section 6 against `npm run start` and review CSP `Report-Only` output.
5. **ClamAV Deferred Status (`R-01`):** Keep `MALWARE_SCANNING_ENABLED="false"` for this release (no antivirus scanning active; files remain unscanned and are never marked `CLEAN`) until a private ClamAV worker is provisioned in a future stage.
6. **After Initial Deploy:** Log in as Admin, enroll MFA at `/auth/mfa`, store all 10 recovery codes offline, verify MFA login, then set `MFA_ENFORCE_ADMIN=true`. Complete live Cloudinary and `CRON_SECRET` test-inbox smoke tests (**R-04**).
7. **Commit & Merge Intentionally:** Review the working-tree diff before committing and pushing to `main`.

> **Retained Non-Compliant Hosting Decision (`COMP-01`):** The owner explicitly elected to retain **Vercel Hobby** without upgrading or migrating. `COMP-01` remains preserved in the risk register as **OWNER-ACCEPTED PLATFORM COMPLIANCE RISK — UNRESOLVED** and is **not** treated as resolved or compliant.
