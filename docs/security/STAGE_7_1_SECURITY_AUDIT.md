# Hirezium — Stage 7.1 Security Audit (Corrected Baseline)

## Audit Baseline Correction

The original Stage 1 baseline consisted of:
> **"Five reported production dependency vulnerabilities (four High and one Moderate), alongside significant authentication, CSRF, CORS and HTTP security-header weaknesses."**

*(Corrects Stage 7 executive summary wording that conflated dependency counts with "five Critical P0 vulnerabilities".)*

### Production Dependency Vulnerability Trajectory

| Severity | Stage 1 Baseline | After Stage 6 | After Stage 6.1 | After Stage 6.2 / 7.1 |
|---|---:|---:|---:|---:|
| Critical | 0 | 0 | 0 | **0** |
| High | 4 | 3 | 2 | **1** *(nested `postcss@8.4.31` inside `next@15.5.31`)* |
| Moderate | 1 | 1 | 1 | **1** *(parent `next` entry for same nested `postcss`)* |
| Total | 5 | 4 | 3 | **2** |

### Key Application Findings Remediated (Stages 2–7.1)

- **P0 — Unauthenticated resume proxy/signing + SSRF + wildcard CORS:** Locked down via `requireAuth` + `lib/resume-access.ts` + `lib/ssrf-guard.ts`.
- **P0 — Raw `recruiter` user leak (incl. `password` hash):** Stripped via explicit safe `select` in `jobs`, `jobs/[id]`, `saved-jobs`.
- **P0 — Hardcoded `JWT_SECRET` fallback & missing algorithm pinning:** Removed; fails closed in production; pinned `HS256`.
- **P0 — Unauthenticated `/api/debug`:** Restricted to `ADMIN` + returns `404` in production.
- **P1 — Missing `tokenVersion` revocation check on legacy tokens:** Enforced on every authenticated request.
- **P1 — Missing root CSRF/Origin & CORS middleware:** Added `lib/csrf.ts` + `middleware.ts` with double-submit `hz_csrf` + `X-CSRF-Token`.
- **P1 — `localStorage` JWT storage:** Eliminated across all client pages/components; cookie-only HttpOnly auth active.
- **P1 — Password policy:** Upgraded in Stage 7.1 from 10 to **15 characters** (NIST SP 800-63B-4) with 72-byte bcrypt guard and legacy login preserved.
- **P1 — Missing HTTP security headers & boot env validation:** Added headers (CSP `Report-Only`, HSTS without `preload`, `nosniff`, `SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`), `poweredByHeader: false`, `productionBrowserSourceMaps: false`, and `instrumentation.ts`.
- **P1 — Default seed credentials:** Guarded `prisma/seed.ts` against production execution and removed `admin123` fallback.
- **P1 — Rate limiting:** Live Upstash `/multi-exec` verified across 2 independent OS processes; fails closed (`503`) in production.

### Remaining Open Items

See `STAGE_7_1_RISK_REGISTER.md` (R-01 through R-08).
