# Hirezium — Stage 7.2 Live Staging QA Report

**Date:** December 22, 2026  
**Note:** No mock test is represented here as live infrastructure verification.

| Staging Test Area | Status | Evidence / Blocker |
|---|---|---|
| Live HTTP security headers, CORS `OPTIONS`, CSRF `403`, `401` lock-downs, fail-closed `503` | **VERIFIED** *(Stage 6.3, `next start`)* | `8/8 PASSED` against real production build. |
| Live Upstash Redis `/multi-exec` concurrency + TTL + cross-instance A→B→A | **VERIFIED** *(Stages 6.4 & 6.5)* | `5×` burst limited `3/2`, cross-instance counter shared across 2 OS processes. |
| Live Nodemailer `10.6.11` SMTP handshake | **VERIFIED** *(Stage 6.4)* | `ok=true` (`smtp.gmail.com:587`, `secure=false`), 0 emails sent. |
| Real ClamAV private daemon (`CLAMAV_HOST`/`PORT`) | **BLOCKED** | External ClamAV worker not provisioned. |
| Admin MFA enrollment & verification in real browser | **BLOCKED** | Requires staging migration `20261222020000_admin_mfa` + `MFA_ENCRYPTION_KEY` + `MFA_ENFORCE_ADMIN=true`. |
| Candidate / Recruiter / Admin interactive browser QA & CSP Report-Only | **BLOCKED (Manual)** | Requires live browser session on staging. |
| Cloudinary staging upload → `CLEAN` → `300s` expiry → delete | **BLOCKED** | Requires staging-only Cloudinary bucket + live scanner. |
| Valid `CRON_SECRET` controlled test-inbox email delivery | **PENDING (Manual)** | Auth checks passed (`401` on missing/invalid); single test-inbox run pending. |
| Neon RLS isolated branch rehearsal | **BLOCKED** | Requires non-production Neon branch + `NOBYPASSRLS` role. |
