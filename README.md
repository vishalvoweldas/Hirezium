# Hirezium

> **Where Talent Meets Opportunity.**

A two-sided recruitment SaaS platform built with **Next.js 15 (App Router)**, **React 19**, **TypeScript 5**, **Tailwind CSS**, and **Prisma ORM** with **PostgreSQL**. Hirezium streamlines job discovery, structured candidate profiles, multi-stage hiring workflows, recruiter outreach, external candidate database management, and deterministic AI-assisted candidate matching.

---

## 1. Project Overview

### Candidate Capabilities
- **Job Discovery & Filtering**: Browse active positions with keyword search and multidimensional filters (department, employment type, location, work mode, experience level).
- **Applications & Resume Upload**: Apply to roles with Cloudinary-backed authenticated resume uploads (PDF/DOC/DOCX, subject to Stage 7.2 quarantine and scan gating).
- **Candidate Portal (`/candidate/*`)**: Manage structured profiles (experience, education, certifications, languages, skills, CTC, location), track active application stages, manage saved jobs, and configure account settings.
- **Stage Progress Tracking**: View real-time progress across configured interview stages (Stage 1–10, Selected, or Rejected).

### Recruiter Capabilities
- **Job & Pipeline Management (`/dashboard/recruiter/*`)**: Create, edit, and archive jobs with 1 to 10 customizable interview/evaluation stages.
- **Multi-Stage Excel Progression**: Upload `.xlsx` result sheets to advance qualifying candidates and enqueue status notifications.
- **Applicant Tracking System (ATS)**: Filter applicants by stage, review authorized resumes, schedule interviews, and export rosters.
- **Bulk Email Campaigns**: Send queued outreach campaigns with merge tags, unsubscribe links, and campaign tracking events.
- **Placement Analytics**: Visualize funnel conversions and placement performance using Recharts.

### Administrator Capabilities
- **Governance & Approvals (`/dashboard/admin/*`)**: Review and approve/invite recruiter accounts, manage jobs, candidates, placements, and enquiries.
- **External Candidate Database**: Import, validate, deduplicate, and audit external candidate spreadsheets (`ExternalCandidate`, `ExternalCandidateImportBatch`, `ExternalCandidateAuditLog`).
- **Candidate Intelligence & Matching (`/dashboard/admin/candidate-intelligence`)**: Analyze job descriptions, inspect structured resume intelligence, evaluate unified candidate matches, and record matching feedback (`MatchingFeedback`).
- **Email Health & Logs (`/dashboard/admin/email-logs`)**: Monitor queued, sent, and failed email notifications, inspect delivery health, and trigger manual retries.
- **Security Controls**: Dedicated TOTP MFA enrollment and recovery codes (`/auth/mfa`), strict role enforcement, and structured security audit logging.

### AI Candidate Intelligence (Deterministic Implementation)
Hirezium's job description analysis (`lib/jd-analyzer.ts`), resume intelligence (`lib/resume-intelligence.ts`), skill taxonomy (`lib/skill-taxonomy.ts`), experience normalization (`lib/experience-normalizer.ts`), and unified hybrid matching (`lib/job-matching.ts`) are implemented **100% locally in deterministic TypeScript**. **No paid third-party LLM APIs (OpenAI, Anthropic, Gemini, etc.) are integrated or called.**

---

## 2. Technology Stack

Versions reflect the actual `package.json` dependencies installed in this repository:

| Layer | Technology & Version |
| :--- | :--- |
| **Framework** | Next.js `15.5.31` (App Router, Route Handlers, Middleware, `instrumentation.ts`) |
| **UI & React** | React `^19.0.0`, React DOM `^19.0.0`, Tailwind CSS `^3.4.1`, Radix UI primitives, Lucide React `^0.468.0`, Framer Motion `^11.15.0` |
| **Language** | TypeScript `^5` (`strict: true`) |
| **ORM & Database** | Prisma `5.22.0` (`@prisma/client` `5.22.0`), PostgreSQL (Neon Serverless compatible) |
| **Rate Limiting** | Upstash Redis REST API (`/multi-exec`) with explicit fallback controls (`lib/rate-limit.ts`) |
| **File Storage** | Cloudinary `^2.5.1` (authenticated `raw` assets with short-lived signed URLs) |
| **Authentication** | `jsonwebtoken` `^9.0.2`, `bcryptjs` `^2.4.3`, HttpOnly cookies, RFC 6238 TOTP MFA (`lib/mfa.ts`) |
| **Email** | Nodemailer `10.6.11` (SMTP transport, queued outbox, retry/backoff, pooled connections) |
| **Validation & Security** | Zod `4.6.7`, strict CSRF/CORS middleware (`lib/csrf.ts`), SSRF guard (`lib/ssrf-guard.ts`), HTML sanitization (`lib/html-sanitize.ts`) |
| **Data & Documents** | SheetJS `xlsx` `0.20.3`, `pdf-parse` `^2.4.5`, `jspdf` `^4.1.0`, `jspdf-autotable` `^5.0.7`, `country-state-city` `^3.2.1` |
| **Charts & Data Fetching** | Recharts `^3.7.0`, `date-fns` `^4.1.0`, `react-markdown` `^10.1.0`, `remark-gfm` `^4.0.1` |

> **Note:** No third-party APM, Sentry, Stripe, Resend, SendGrid, PostHog, or paid LLM SDKs are installed.

---

## 3. Architecture

- **Frontend**: Next.js App Router pages across public marketing routes (`/`, `/jobs`, `/jobs/[id]`, `/hire-talent`, `/services`, `/about-us`, `/contact-us`), authentication routes (`/auth/*`), candidate portal (`/candidate/*`), recruiter dashboard (`/dashboard/recruiter/*`), and admin dashboard (`/dashboard/admin/*`).
- **Backend / API**: Next.js Route Handlers under `app/api/` covering auth, MFA, jobs, applications, interviews, saved jobs, resume upload/view/sign, placements, stage uploads, email campaigns, tracking/unsubscribe, admin governance, external candidates, candidate intelligence, cron queue processing, and scanner webhooks.
- **Middleware (`middleware.ts`)**: Runs on `/api/:path*` to enforce strict Origin/Referer validation, double-submit CSRF tokens on state-changing browser requests, explicit CORS allowlisting, and default `Cache-Control: no-store`. Machine-to-machine routes (`/api/cron/*`, `/api/webhooks/*`) enforce their own secret/HMAC authentication.
- **Startup Validation (`instrumentation.ts`)**: Executes `validateServerEnvironment()` (`lib/env.ts`) once on Node runtime boot to report missing/weak secrets or unsafe `NEXT_PUBLIC_*` variable names without logging secret values.
- **Database (`prisma/schema.prisma`)**: PostgreSQL schema with 14 ordered migrations under `prisma/migrations/` covering core recruitment, structured profiles, external candidates, intelligence/matching feedback, CTA tracking, job archiving, Stage 7.2 Admin MFA (`20261222020000_admin_mfa`), and file quarantine (`20261222030000_file_quarantine`). Row-Level Security blueprints exist in `prisma/rls/` (not yet applied to production).
- **Rate Limiting (`lib/rate-limit.ts`)**: Uses Upstash Redis REST API for distributed rate limiting on auth and sensitive mutations. Fails closed in production if Upstash is unconfigured/unreachable unless `RATE_LIMIT_ALLOW_MEMORY_FALLBACK="true"` is explicitly set.
- **Storage & File Security**: Uploads go through validation, SHA-256 checksumming, `FileScanRecord` quarantine registration, and ClamAV TCP adapter (`lib/malware-scanner.ts`). Authorized resume previews (`app/api/resume/view/route.ts`) use a `300s` signed URL TTL and `safeOutboundFetch`.
- **Background Processing**: Email notifications are stored in PostgreSQL (`EmailNotification` / `BulkEmailCampaign`) and processed via inline batching during campaign sends, manual Admin retries, and the scheduled Vercel Cron endpoint `/api/cron/process-email-queue`.

---

## 4. Local Development Setup

### Prerequisites
- **Node.js**: `v18.18.0+` (`v20.x` or `v22.x` LTS recommended)
- **npm**: `v9+`
- **PostgreSQL**: Local PostgreSQL 14+ or a Neon development branch
- **Cloudinary** account (for resume uploads)
- **SMTP** credentials (optional for non-email local testing; required to send emails)

### Installation
```bash
git clone https://github.com/vishalvoweldas/Hirezium.git
cd Hirezium
npm install
```
`npm install` automatically runs `prisma generate` via the `postinstall` script.

### Environment Configuration
Copy `.env.example` to `.env` and populate local values:
```bash
# PowerShell
Copy-Item .env.example .env

# macOS / Linux
cp .env.example .env
```

### Database Setup (Local Only)
```bash
# Generate Prisma Client (if needed)
npx prisma generate

# Apply ordered migrations to your LOCAL database
npx prisma migrate deploy

# Optional: seed local development data
npx prisma db seed
```

### Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### Verification, Lint & Build Commands
```bash
# TypeScript type-check
npx tsc --noEmit

# ESLint check
npm run lint

# Production build
npm run build

# Start production build locally
npm run start
```

Automated verification scripts live under `scripts/` and are run with `npx tsx scripts/<name>.ts` (see `docs/security/STAGE_7_2_FINAL_AUDIT.md` for the 11 security regression suites).

---

## 5. Environment Variables

See [`.env.example`](./.env.example) for the complete annotated template. Summary:

| Variable | Required | Scope | Purpose |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | Yes | Server-only | PostgreSQL connection URL (Neon `-pooler` with SSL recommended). |
| `NEXT_PUBLIC_APP_URL` | Yes | Public | Canonical app URL (HTTPS required in production). |
| `ALLOWED_ORIGINS` | No | Server-only | Optional comma-separated extra origins for CORS/CSRF allowlist. |
| `JWT_SECRET` | Yes | Server-only | Session JWT signing secret (min 32 chars, unique). |
| `CRON_SECRET` | Yes | Server-only | Authenticates `/api/cron/process-email-queue` (min 32 chars, unique). |
| `TRACKING_SECRET` | Recommended | Server-only | Dedicated HMAC secret for email tracking/unsubscribe tokens. |
| `MFA_ENCRYPTION_KEY` | For MFA | Server-only | Dedicated 32-byte AES-256-GCM key (64 hex or 32-byte base64). Never reuse `JWT_SECRET` or `CRON_SECRET`. |
| `MFA_ENFORCE_ADMIN` | No | Server-only | Set `"true"` after staging migration + admin MFA enrollment. |
| `MFA_ENFORCE_RECRUITER` | No | Server-only | Set `"true"` to enforce MFA for recruiters. |
| `UPSTASH_REDIS_REST_URL` | Prod recommended | Server-only | Upstash Redis REST URL for distributed rate limiting. |
| `UPSTASH_REDIS_REST_TOKEN` | Prod recommended | Server-only | Upstash Redis REST token. |
| `RATE_LIMIT_ALLOW_MEMORY_FALLBACK` | No | Server-only | Dev/test opt-in to per-instance memory fallback; keep `"false"` in production. |
| `CLOUDINARY_CLOUD_NAME` | Yes | Server-only | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | Yes | Server-only | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | Yes | Server-only | Cloudinary API secret. |
| `EMAIL_HOST` | Yes | Server-only | SMTP server hostname. |
| `EMAIL_PORT` | Yes | Server-only | SMTP port (e.g. `587` or `465`). |
| `EMAIL_SECURE` | Yes | Server-only | `"true"` for TLS/465, `"false"` for STARTTLS/587. |
| `EMAIL_USER` | Yes | Server-only | SMTP username. |
| `EMAIL_PASSWORD` | Yes | Server-only | SMTP password or app password. |
| `EMAIL_FROM` | Yes | Server-only | Default sender address. |
| `EMAIL_REPLY_TO` | No | Server-only | Reply-To address for outgoing emails. |
| `ADMIN_NOTIFICATION_EMAIL` | No | Server-only | Recipient for administrative notification emails. |
| `MALWARE_SCANNING_ENABLED` | No (default `false`) | Server-only | Temporarily deferred for this release. Set `"true"` only after provisioning a private ClamAV worker to enforce fail-closed scanning. |
| `CLAMAV_HOST` | Deferred | Server-only | Future private external ClamAV TCP daemon host (not required while scanning is deferred). |
| `CLAMAV_PORT` | Deferred | Server-only | Future ClamAV TCP daemon port (default `3310`). |
| `SCANNER_WEBHOOK_SECRET` | Deferred | Server-only | Future HMAC-SHA256 secret verifying `POST /api/webhooks/file-scan` when scanning is enabled. |
| `MAX_*` / `CRON_EMAIL_BATCH_LIMIT` / `LIMIT_WARN_THRESHOLD_PCT` | No | Server-only | Optional overrides for centralized free-tier limits in `lib/limits.ts`. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `TEST_BASE_URL` | Local only | Local scripts | Used only by `prisma/seed.ts` and local smoke test scripts. |

Never commit `.env`, `.env.local`, or any secret values. Generate unique random secrets with:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 6. Security

Implemented and verified controls:
- **Authentication & Authorization**: `bcryptjs` password hashing, HttpOnly JWT session cookies, `requireAuth` / `requireRole` guards on API routes, and server-side ownership checks on resume and application access.
- **MFA (Stage 7.2)**: AES-256-GCM encrypted TOTP secrets (`MFA_ENCRYPTION_KEY`), RFC 6238 verification with replay protection, 10 single-use SHA-256-hashed recovery codes, and short-lived `hz_mfa_challenge` cookie rejected by `requireAuth`. Enforcement flags (`MFA_ENFORCE_ADMIN`, `MFA_ENFORCE_RECRUITER`) remain configurable for safe rollout.
- **CSRF & CORS (`middleware.ts`, `lib/csrf.ts`)**: Strict exact-match Origin/Referer validation, double-submit CSRF token (`hz_csrf` / `x-csrf-token`) on state-changing requests, explicit CORS allowlist (no wildcards), and `Cache-Control: no-store`.
- **Security Headers (`next.config.js`)**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, and `Content-Security-Policy-Report-Only` (report-only pending browser QA review before enforcement).
- **Rate Limiting (`lib/rate-limit.ts`)**: Upstash Redis distributed limiting on auth/mutation endpoints with bounded in-memory fallback disabled in production unless explicitly opted in.
- **File Security & Deferred Malware Scanning**:
  - All uploads enforce extension allowlisting, MIME type validation, real magic-byte signature verification, file size limits, safe filename sanitization, path-traversal protection, authenticated Cloudinary `raw` storage (`300s` signed URLs), `requireAuth`/`requireRole`, and object-level ownership checks.
  - **ClamAV antivirus scanning is temporarily deferred for this release** (`MALWARE_SCANNING_ENABLED="false"` by default). Uploaded files are **not** malware-scanned, **not** marked `CLEAN`, and must be treated as untrusted.
  - Modular scanner and quarantine infrastructure (`lib/malware-scanner.ts`, `lib/file-scan-gate.ts`, `app/api/webhooks/file-scan/route.ts`, `FileScanRecord`) remains intact. Setting `MALWARE_SCANNING_ENABLED="true"` re-enables strict **fail-closed** gating (`403`/`503`/`422`) when a private ClamAV daemon is provisioned.
  - Scanner callbacks (`POST /api/webhooks/file-scan`) enforce HMAC-SHA256 signature verification, ±5 minute timestamp tolerance, checksum matching, idempotency, and strict state transitions (`QUARANTINED` cannot jump directly to `CLEAN`).
- **SSRF & Output Protection**: `safeOutboundFetch` allowlists Cloudinary hosts on resume fetches; HTML sanitization applied to outgoing/rendered content; `app/api/debug/route.ts` returns `404` in production and requires `ADMIN` role.

**Not yet live in production / open items:**
- No live external ClamAV worker is provisioned yet (**R-01**).
- `Content-Security-Policy` is still in `Report-Only` mode pending manual browser QA (**R-02**).
- PostgreSQL Row-Level Security blueprints (`prisma/rls/`) have not yet been rehearsed on an isolated Neon branch (**R-03**).
- Nested `postcss@8.4.31` inside `next@15.5.31` remains an accepted build-time-only advisory (**R-05**).

---

## 7. Infrastructure

| Service | Role | Free-Tier Considerations |
| :--- | :--- | :--- |
| **Vercel** | Hosting Next.js app, middleware, API routes, and daily cron | Subject to bandwidth, function invocation, and 1-cron/day limits on Hobby. Free-tier availability and quotas are not guaranteed. |
| **Neon PostgreSQL** | Serverless PostgreSQL database | Use the `-pooler` endpoint. Daily cron allows scale-to-zero after idle instead of keeping compute permanently awake. |
| **Cloudinary** | Authenticated `raw` resume storage | Uses `300s` internal signed URL TTL and avoids redundant CDN fallbacks on `5xx`/oversized errors. Watch monthly credit consumption. |
| **Upstash Redis** | Distributed rate limiting | Consumes `3–6` Redis commands per auth mutation (`0` on public browsing). |
| **Gmail SMTP** | Transactional and bulk email delivery | Personal Gmail accounts cap around ~500 emails/day; keep bulk sends throttled via the queued outbox. |

> **Hosting Compliance Notice (`COMP-01`):** Vercel's **Hobby** plan restricts usage to **personal, non-commercial projects**. Hirezium is a commercial recruitment platform, so Hobby is **not** compliant for commercial production use. The project owner explicitly chose to retain Vercel Hobby without upgrading or migrating; this remains tracked as **OWNER-ACCEPTED PLATFORM COMPLIANCE RISK — UNRESOLVED**.

---

## 8. Scheduled Jobs

`vercel.json` defines a single cron job:

```json
{
  "path": "/api/cron/process-email-queue",
  "schedule": "0 3 * * *"
}
```

- **Schedule**: `0 3 * * *` — once daily at **03:00 UTC (08:30 IST)** (reduced from `*/2 * * * *` to protect Neon free-tier compute and align with Vercel daily cron limits).
- **Authentication**: Constant-time comparison against `CRON_SECRET` via `Authorization: Bearer <secret>` or `x-cron-secret`. Unauthorized calls return `401`.
- **Behavior**:
  1. Recovers stale `SENDING` locks older than **5 minutes** (`lockedAt < now - 5m`).
  2. Atomically claims up to `20` due `QUEUED` or retryable `FAILED` notifications (`lockedAt: null`).
  3. Re-checks recipient eligibility before SMTP delivery.
  4. Updates parent `BulkEmailCampaign` status accurately without prematurely marking queued campaigns complete.
- **Retry Delay Trade-Off**: Transient failed notifications not retried inline during bulk sending or manually via Admin (`/api/admin/email-logs`) may experience **up to a 24-hour automatic retry delay**.

---

## 9. Deployment Checklist

Do **not** deploy directly to production without completing these prerequisites:

1. **Verify Environment Variables**: Confirm every required server-only variable from Section 5 is set in the target environment with unique cryptographic secrets (`JWT_SECRET`, `CRON_SECRET`, `MFA_ENCRYPTION_KEY`, `TRACKING_SECRET`). Verify no secrets are placed in `NEXT_PUBLIC_*`. *(Note: `COMP-01` — Vercel Hobby commercial-use restriction — is retained as **OWNER-ACCEPTED PLATFORM COMPLIANCE RISK — UNRESOLVED** per owner decision.)*
3. **Review & Apply Database Migrations (Staging First)**: Rehearse all 14 ordered migrations—especially `20261222020000_admin_mfa` and `20261222030000_file_quarantine`—on an isolated staging database using `prisma migrate deploy`.
4. **Build Verification**: Ensure `npx tsc --noEmit`, `npm run lint`, and `npm run build` succeed cleanly.
5. **File Scanning Status**: ClamAV malware scanning is **deferred** for this release (`MALWARE_SCANNING_ENABLED="false"`). Re-enable with a live private ClamAV worker (`CLAMAV_HOST`, `CLAMAV_PORT`, `SCANNER_WEBHOOK_SECRET`) in a future stage.
6. **Verify Vercel Configuration**: Confirm `vercel.json` retains `buildCommand: "prisma generate && next build"` and cron `0 3 * * *`.
7. **Post-Deployment Smoke Tests**: Verify auth/login/logout, CSRF rejection, MFA enrollment (before enabling `MFA_ENFORCE_ADMIN=true`), Cloudinary authenticated upload/signed URL expiry/delete, `CRON_SECRET` rejection (`401`) and authorized test-inbox delivery, and browser QA across Candidate, Recruiter, and Admin with CSP `Report-Only` review.

---

## 10. Documentation & Audits

- [docs/README.md](./docs/README.md) — Full index of security audits, infrastructure audits, risk registers, and release reports.
- [docs/release/PRE_PRODUCTION_RELEASE_AUDIT.md](./docs/release/PRE_PRODUCTION_RELEASE_AUDIT.md) — Latest pre-production release readiness audit.
- [SETUP_GUIDE.md](./SETUP_GUIDE.md) — Detailed step-by-step setup guide.
- [STAGE_UPLOAD_GUIDE.md](./STAGE_UPLOAD_GUIDE.md) — Recruiter guide for multi-stage Excel progression.

---

## Maintainer & License

- **Repository**: [https://github.com/vishalvoweldas/Hirezium.git](https://github.com/vishalvoweldas/Hirezium.git)
- **License**: MIT
