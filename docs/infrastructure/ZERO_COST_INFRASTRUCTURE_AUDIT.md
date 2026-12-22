# Hirezium — Zero-Cost Infrastructure Audit

**Date:** December 22, 2026  
**Mode:** Audit completed; approved zero-cost code optimizations implemented (`lib/limits.ts`, `resume/view` fallback). **`vercel.json` unchanged pending cron schedule approval.**  
**Target Budget:** ₹0 / month additional infrastructure

## 1. Existing External Service Inventory

| Service | Purpose | Billing Model | Paid AI / Add-On SDKs Found | Key Env Vars |
|---|---|---|---|---|
| **Vercel** | Next.js 15.5.31 hosting, middleware, cron | Hobby (Free) / Pro | None | `NEXT_PUBLIC_APP_URL`, `CRON_SECRET` |
| **Neon PostgreSQL** | Primary DB + Prisma 5.22.0 | Free tier | None | `DATABASE_URL` |
| **Cloudinary** | Authenticated `raw` resume storage | Free tier | None | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| **Upstash Redis** | Distributed `/multi-exec` rate limiting | Free tier | None | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` |
| **Gmail SMTP (Nodemailer 10.6.11)** | Transactional & bulk email delivery | Free (daily send cap) | None (no Resend/SendGrid) | `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_SECURE`, `EMAIL_USER`, `EMAIL_PASSWORD`, `EMAIL_FROM` |
| **AI / Matching Engine** | JD analysis, resume parsing, hybrid matching | **In-process TypeScript** | **0 paid LLM APIs** (no OpenAI/Anthropic/Gemini) | None |
| **Payments / Analytics SaaS** | None found | N/A | **0** (no Stripe/Sentry/PostHog) | None |

## 2. Critical Findings Discovered

### F-01 — `vercel.json` Cron Every 2 Minutes (`*/2 * * * *`) (CRITICAL Free-Tier & Neon Exhaustion Risk)
- **File:** `vercel.json` (`"schedule": "*/2 * * * *"`)
- **Impact:**
  1. **Vercel Hobby incompatibility:** Vercel Hobby restricts cron jobs to **once per day**. A `*/2 * * * *` cron will fail deployment on Hobby or require a paid Pro plan.
  2. **Neon Free compute exhaustion:** 720 invocations/day (`21,600`/month) keep Neon serverless compute **permanently awake** (preventing scale-to-zero after 5 minutes of idle), exhausting Neon's free compute-hours allowance in days.
- **Recommended fix (awaiting approval):** Change cron schedule to **`0 3 * * *`** (once daily at 03:00 UTC) and rely on opportunistic in-request queue processing during active bulk campaign sends (already supported by `processBulkCampaignBatch`!).

### F-02 — Vercel Hobby Commercial-Use Compliance Restriction (LEGAL / COMPLIANCE)
- **Policy:** Vercel's **Hobby** plan is strictly limited to **personal, non-commercial use**.
- **Assessment:** Hirezium (`https://www.hirezium.com/`) operates a commercial recruitment platform with Hire Talent enquiries, recruiter accounts, and placement services. It **does not qualify** for Vercel Hobby under Vercel's Terms of Service.
- **Action required:** Documented for project-owner decision (no hosting migration performed without approval). Alternatives include upgrading when revenue allows or evaluating free commercial-friendly hosting tiers later.

### F-03 — Upstash Rate-Limit Command Overhead
- Each `checkRateLimit()` executes 3 Redis commands (`INCR`, `EXPIRE NX`, `TTL`) inside `/multi-exec`.
- Endpoints with 2 rules (`login`, `signup`, `forgot-password`) consume **6 commands/request**.
- **Headroom:** Easily fits within Upstash Free (`500,000` commands/month → ~83,000 auth mutations/month), **as long as** non-auth polling/reads do not invoke Redis.

### F-04 — Gmail SMTP Daily Sending Quota
- Using Gmail SMTP (`smtp.gmail.com:587`) limits sending to ~500 emails/day (personal Gmail) or ~2,000/day (Workspace), risking temporary account suspension on large bulk campaigns.

### F-05 — Malware Scanning Under ₹0 Budget
- No paid AV SaaS or VPS is introduced.
- **Fail-closed posture preserved:** Files remain `PENDING_SCAN` / `SCAN_FAILED` (never auto-marked `CLEAN`), blocking downloads, previews, parsing, AI indexing, and spreadsheet processing until a free/self-hosted or future ClamAV worker is explicitly provisioned.
- Basic MIME/extension/magic-byte/size validation is **not** malware scanning.
