# Hirezium — Production Release Checklist (Stage 7.1)

## Environment Scope Distinction

| Scope | Verified? | Notes |
|---|---|---|
| Local `.env` | **YES** (presence only, no values printed) | All 12 required keys present (`DATABASE_URL`, `JWT_SECRET`, `CRON_SECRET`, `UPSTASH_REDIS_REST_*`, `CLOUDINARY_*`, `EMAIL_*`, `NEXT_PUBLIC_APP_URL`). |
| Staging env | **PENDING** | Verify all 12 keys + `ALLOWED_ORIGINS` (if needed). |
| Vercel Production env | **NOT VERIFIED** | Requires project-owner inspection in Vercel dashboard. |

## Pre-Launch P0 Checklist

- [ ] Inspect **Vercel Production** environment variables (confirm high-entropy 32+ char `JWT_SECRET` & `CRON_SECRET`, Upstash credentials, HTTPS `NEXT_PUBLIC_APP_URL`, no secret `NEXT_PUBLIC_*` keys).
- [ ] Run `npx prisma migrate status` and apply pending migrations (`20261222000000_cta_click_tracking`, `20261222010000_job_archive`) in a controlled maintenance window on staging first, then production.
- [ ] Complete real-browser QA across **Candidate**, **Recruiter**, and **Admin** portals (verify HttpOnly/Secure/SameSite cookies, zero `localStorage` tokens, CSRF headers, logout, password-change revocation).
- [ ] Review browser **CSP `Report-Only`** violations before switching to enforced `Content-Security-Policy`.
- [ ] Execute 1 controlled staging **Cloudinary** round-trip (upload → authorized download → confirm `300s` expiry → cross-account `403` → account deletion cleanup).
- [ ] Execute 1 controlled `POST /api/cron/process-email-queue` with valid `CRON_SECRET` against a test inbox only.
- [ ] Record explicit project-owner sign-off for **R-01** (malware scanning deferred for pilot), **R-05** (nested build-time `postcss@8.4.31`), and **R-08** (Admin MFA timeline).

## P1 Post-Launch / Broader Rollout

- [ ] Implement mandatory TOTP MFA for `ADMIN` and `RECRUITER` (`MFA_IMPLEMENTATION_ASSESSMENT.md`).
- [ ] Deploy ClamAV / cloud AV scanner (`FILE_MALWARE_SCANNING_PLAN.md`).
- [ ] Execute isolated Neon branch RLS rehearsal (`RLS_STAGING_REHEARSAL.md`).
- [ ] Configure Upstash Redis quota/latency/outage alerts and SIEM log retention.
