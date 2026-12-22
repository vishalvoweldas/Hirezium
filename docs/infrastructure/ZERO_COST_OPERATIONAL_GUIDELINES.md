# Hirezium — Zero-Cost Operational Guidelines

## Daily / Weekly Free-Tier Checks (₹0 Budget)

1. **Neon PostgreSQL:** Check CU-hours consumed (target `<70%` of free monthly cap) and confirm `DATABASE_URL` uses the `-pooler` endpoint. Never run polling loops that wake the DB every few minutes.
2. **Upstash Redis:** Check monthly command usage (target `<70%` of 500k). If usage spikes, inspect `429` logs for bot traffic on `/api/auth/*`.
3. **Cloudinary:** Check monthly credit usage (target `<18 / 25` credits). Avoid bulk re-downloading resumes (`scripts/backfill-resumes.ts`) unnecessarily.
4. **Gmail SMTP:** Keep daily bulk sends well under 400/day on personal Gmail (spread large campaigns across days via queued outbox).
5. **Vercel:** Monitor bandwidth and function invocations. Plan commercial hosting upgrade/migration once platform revenue supports it (Hobby is non-commercial per ToS).

## Malware Scanning Policy Under ₹0 Budget

- While no trusted antivirus worker is configured, **all uploaded files stay quarantined (`PENDING_SCAN` / `SCAN_FAILED`)** — never auto-approved as `CLEAN`.
- Downloads, previews, resume parsing, AI indexing, and spreadsheet processing remain fail-closed until a real scanner (e.g., future free-tier/self-hosted ClamAV worker) is deployed and verified.
- Never claim magic-byte/MIME/size checks equal malware scanning.

## Never Do

- Do not enable automatic paid-plan upgrades without owner approval.
- Do not bypass fail-closed rate limiting or malware scanning to reduce usage.
- Do not run production migrations or deployments without explicit authorization.

## Implementation Status (December 22, 2026)

- `lib/limits.ts` implemented and type-checked.
- `app/api/resume/view/route.ts` Cloudinary fallback & `300s` internal TTL optimized.
- `vercel.json` cron updated to **`0 3 * * *`** (once daily at 03:00 UTC; up to 24-hour automatic retry delay for transient failures not manually retried by Admin).
