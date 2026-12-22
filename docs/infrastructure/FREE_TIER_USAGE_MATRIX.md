# Hirezium — Free-Tier Usage Matrix

| Service | Published Free-Tier Quota (Verify in Dashboard) | Current Code Pattern | Overage / Suspension Risk |
|---|---|---|---|
| **Vercel Hobby** | 100 GB bandwidth/mo, 1M edge/function invocations/mo, **1 cron/day max**, **non-commercial only** | `vercel.json` has `*/2 * * * *` cron (`21,600`/mo) | **HIGH** (cron deploy failure + commercial ToS violation) |
| **Neon Free** | 0.5 GB storage, **~100 CU-hours/mo** (auto-suspends after 5m idle) | `*/2 * * * *` cron prevents scale-to-zero → ~720 CU-hrs/mo | **CRITICAL** (db suspends mid-month) |
| **Cloudinary Free** | 25 credits/mo (~25 GB storage OR bandwidth) | Authenticated `raw` PDF/DOC/DOCX (5MB cap); unshared cleanup on account delete; redundant 5xx fallback removed (`300s` internal TTL) | **LOW** (watch bulk backfills) |
| **Upstash Redis Free** | 500k commands/mo, 256 MB storage | `3–6` cmds per auth mutation only; `0` cmds on public browsing | **LOW** (~83k auth mutations/mo) |
| **Gmail SMTP** | ~500 emails/day (personal account) | Pooled `maxConnections: 3`, outbox retries, bulk campaign batching | **MEDIUM** (bulk blasts >500/day fail or throttle) |
| **AI / Matching** | N/A (100% local TS) | Deterministic scoring in `lib/job-matching.ts` | **₹0 / ZERO** |

> **Note:** Actual live dashboard usage metrics are not accessible from this local repository; verify exact consumption directly inside the Vercel, Neon, Cloudinary, and Upstash consoles.
