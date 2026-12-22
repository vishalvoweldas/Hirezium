# Stage 7.1 — Assertion-Level Security Test Inventory

**Total reported passing assertions across 10 scripts:** `97`  
**Actual unique security behaviors tested (after deduplication):** `81`  
**Overlapping / repeated assertions:** `16` (primarily repeated env/SSRF/rate-limit/header/email checks verified at different layers: unit, route-level, live HTTP, and cross-instance)

> **Audit Correction:** Previous Stage 7 phrasing described all `97` checks as unique. This inventory separates total assertions (`97`) from distinct security behaviors (`81`).

## Summary by Script

| Script | Reported Assertions | Unique Behaviors | Primary Layer |
|---|---:|---:|---|
| `scripts/verify-security-stage2.ts` | 12 | 12 | Unit + Static P0 checks |
| `scripts/verify-security-stage3.ts` | 23 | 22 | Route-level auth/authz integration |
| `scripts/verify-security-stage4.ts` | 16 | 14 | Middleware, XSS, upload, SSRF unit |
| `scripts/verify-security-stage5.ts` | 10 | 10 | Cookie-only, CSRF, export, audit |
| `scripts/verify-security-stage6.ts` | 6 | 5 | Dependency, seed, header, env |
| `scripts/verify-security-stage6-1.ts` | 5 | 4 | Zod 4 migration, env wiring, PostCSS |
| `scripts/verify-security-stage6-2.ts` | 4 | 4 | Prod RL fail-closed, boot hook, SheetJS |
| `scripts/verify-security-stage6-3-staging.ts` | 8 | 5 | Live HTTP `next start` smoke |
| `scripts/verify-security-stage6-4.ts` | 7 | 3 | Live Upstash burst + live SMTP handshake |
| `scripts/verify-security-stage6-5.ts` | 6 | 2 | Cross-instance Redis + SSRF local redirect |
| **TOTAL** | **97** | **81** | **Unit + Route + Live HTTP + Live External** |

## Deduplication Notes (16 Repeated / Layered Assertions)

- **Auth / `JWT_SECRET` fail-closed:** Checked statically in Stage 2, unit-tested in Stage 3 (`generateToken` throws without `tokenVersion`), and runtime-tested in Stage 6.5 (missing `JWT_SECRET` throws).
- **SSRF IP blocking:** Unit-tested in Stage 4 (`isBlockedIpAddress` + `validateOutboundUrl`), re-verified in Stage 6.4 (same IP list), and extended in Stage 6.5 with a live local `127.0.0.1` `302` redirect check.
- **Unauthenticated `resume/view`, `resume/sign`, `debug`, `cron`:** Tested in-process in Stage 3 and over real HTTP in Stage 6.3.
- **Production fail-closed `503` (missing Redis):** Unit-tested in Stage 6.2, live-tested over HTTP in Stage 6.3, bad-credentials tested in Stage 6.4, and fresh-process tested in Stage 6.5.
- **`validateServerEnvironment()`:** Unit-tested in Stage 6, route-wiring checked in Stage 6.1, boot hook checked in Stage 6.2, and `register()` invoked in Stage 6.4.
- **`next` stays on `15.5.x`:** Checked in both Stage 6 and Stage 6.1.
- **Rate-limit fallback off:** Verified implicitly in Stage 6.2/6.3/6.5 and asserted in Stage 6.4.

## Key Unique Security Behaviors Verified (`81`)

1. **Resume Access & Path Safety (Stage 2/3):** Valid `hirezium/resumes` & `hireflow/resumes` accepted; traversal/arbitrary URLs rejected; Candidate own-only (`200`) vs foreign/external (`403`); Recruiter own-job applicant (`200`) vs other recruiter (`403`), arbitrary unapplied registered (`403`), external (`403`); Admin external (`200`).
2. **JWT & Session Revocation (Stage 2/3):** HS256 round-trip, `alg:none` rejected, tampered payload rejected, missing `tokenVersion` rejected (`401`), mismatched `tokenVersion` rejected (`401`).
3. **Password Policy & Account Deletion (Stage 3, updated Stage 7.1):** `<15` chars rejected (incl. `14`), `15+` lowercase passphrase accepted, common/repeated rejected, `>72` UTF-8 bytes rejected, legacy bcrypt hash still verifies; `delete-account` requires password, ignores foreign `userId`, deletes caller only, cleans up unshared Cloudinary assets.
4. **CSRF, Origin & CORS (Stage 4/5/6.3):** Disallowed `Origin`, `Origin: null`, disallowed `Referer`, cookie-only missing both headers rejected (`403`); same-origin & apex twin allowed; `/api/cron/*` exempt; double-submit `hz_csrf` + `X-CSRF-Token` enforced; preflight `204`/`403`; `localStorage`/`sessionStorage` token refs eliminated.
5. **XSS, Uploads & Exports (Stage 4/5/6.2):** `sanitizeEmailHtml` strips `<script>`, `<iframe>`, `<svg>`, `on*`, `javascript:`/`data:`; `isSafeCtaUrl` blocks dangerous schemes; genuine PDF/DOCX/CSV accepted; spoofed `MZ`/HTML-CSV/traversal/mismatched-MIME/oversized rejected; spreadsheet formula prefixes neutralized; SheetJS `0.20.3` `.xlsx` & `.xls` round-trips verified.
6. **Live Infrastructure & Hardening (Stage 6/6.1/6.3/6.4/6.5):** `nodemailer@10.6.11` live SMTP `verify()` succeeded; `zod@4.6.7` migrated across 20 routes; `prisma/seed.ts` refuses prod; security headers & no `X-Powered-By` live on `next start`; `audit-log.ts` redacts sensitive keys; Upstash `/multi-exec` atomic `5×` burst (`3` allowed / `2` blocked) and cross-instance A→B→A counter sharing verified.

## Still NOT Covered by Automated Tests

- Privileged Admin/Recruiter MFA (not implemented yet — see `MFA_IMPLEMENTATION_ASSESSMENT.md`).
- Malware / antivirus scanning (not implemented — see `FILE_MALWARE_SCANNING_PLAN.md`).
- Live PostgreSQL RLS execution on an isolated Neon branch (blocked — see `RLS_STAGING_REHEARSAL.md`).
- Interactive browser QA across Candidate, Recruiter, and Admin portals.
- Live Cloudinary upload → 300s expiry → deletion round-trip.
- Valid `CRON_SECRET` end-to-end delivery to a test inbox.
