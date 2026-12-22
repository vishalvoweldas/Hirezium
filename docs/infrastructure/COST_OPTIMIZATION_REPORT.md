# Hirezium — Zero-Cost Infrastructure Implementation Report

**Date:** December 22, 2026  
**Status:** Approved optimizations implemented **including `vercel.json` cron schedule updated to `0 3 * * *` (once daily at 03:00 UTC)**.

## Changes Implemented

1. **Centralized Configurable Free-Tier Limits (`lib/limits.ts` — new):**
   - `FREE_TIER_LIMITS`: env-overridable caps for resume (`5MB`), placement (`5MB`), stage (`10MB`) uploads, external imports (`25,000` rows), daily emails (`400`), cron batch size (`20`), matching candidates (`5,000`), and warning threshold (`80%`).
   - `evaluateUsageThreshold()`: emits structured JSON `FREE_TIER_LIMIT` warnings/exceeded logs without secrets or PII.
2. **Cloudinary Bandwidth Optimization (`app/api/resume/view/route.ts`):**
   - Shortened internal signed URL TTL from `7200s` → **`300s`**.
   - Avoids calling `generateSignedCdnUrl` on upstream `5xx` errors or oversized-response rejections; only falls back on missing response, `401`, `403`, or `404`.
   - Preserves 100% of `requireAuth`, `canUserAccessResume`, `checkFileScanAccess`, and `safeOutboundFetch` controls.

## Cron Change Applied (`vercel.json`)

- **Updated schedule:** `*/2 * * * *` → **`0 3 * * *`** (`21,600` → **`30` invocations/month**, `-99.86%`).
- **Preserved:** Exact path (`/api/cron/process-email-queue`), `CRON_SECRET` constant-time auth, stale `SENDING` lock recovery (`>5m`), atomic claim idempotency (`lockedAt: null`), inline campaign batching (`POST /api/email/bulk`), and Admin manual retry (`POST /api/admin/email-logs`).
- **Documented trade-off:** Up to **24-hour maximum automatic retry delay** for transient failed notifications not manually retried by Admin.

## Before / After Estimates

| Metric | Before | After Current Edits | After Approved Cron Change |
|---|---:|---:|---:|
| Cron invocations / month | 21,600 | 21,600 *(unchanged)* | **30** |
| Neon idle CU-hours / month | ~720 hrs | ~720 hrs *(unchanged)* | **<5–10 hrs** (scales to zero) |
| Internal `resume/view` URL TTL | 7200s | **300s** | 300s |
| Redundant Cloudinary CDN fallback on 5xx/oversize | Yes | **Eliminated** | Eliminated |
| New paid services / deps | 0 | **0** | 0 |
