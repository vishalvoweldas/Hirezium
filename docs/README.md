# Hirezium Documentation Index

This directory preserves all security audit evidence, risk registers, infrastructure audits, operational guidelines, and release-readiness records for **Hirezium**. Historical documents are retained intact for auditability.

> **Current Snapshot Note (December 22, 2026):** `vercel.json` cron schedule has been updated from `*/2 * * * *` to **`0 3 * * *`** (once daily at 03:00 UTC / 08:30 IST). Some earlier point-in-time infrastructure audit snapshots below still reference the pre-change `*/2 * * * *` schedule as historical evidence.

---

## Release Readiness

| Document | Purpose |
| :--- | :--- |
| [release/PRE_PRODUCTION_RELEASE_AUDIT.md](./release/PRE_PRODUCTION_RELEASE_AUDIT.md) | Final pre-production cleanup, documentation, configuration, test verification, risk summary, and GO / NO-GO release gate report. |

---

## Infrastructure & Zero-Cost Optimization (`docs/infrastructure/`)

| Document | Purpose |
| :--- | :--- |
| [ZERO_COST_INFRASTRUCTURE_AUDIT.md](./infrastructure/ZERO_COST_INFRASTRUCTURE_AUDIT.md) | Complete external service inventory, billing models, and zero-cost findings (cron, Vercel Hobby ToS, Upstash, Gmail SMTP, malware scanning). |
| [FREE_TIER_USAGE_MATRIX.md](./infrastructure/FREE_TIER_USAGE_MATRIX.md) | Free-tier quotas, usage patterns, and overage/suspension risk matrix across Vercel, Neon, Cloudinary, Upstash, and Gmail SMTP. |
| [COST_OPTIMIZATION_REPORT.md](./infrastructure/COST_OPTIMIZATION_REPORT.md) | Zero-cost implementation report (`lib/limits.ts`, `resume/view` TTL & fallback optimization, and `vercel.json` cron update to `0 3 * * *`). |
| [ZERO_COST_OPERATIONAL_GUIDELINES.md](./infrastructure/ZERO_COST_OPERATIONAL_GUIDELINES.md) | Ongoing monitoring checklist and fail-closed security policy under a ₹0 additional infrastructure budget. |

---

## Security Audits & Hardening (`docs/security/`)

### Stage 7.2 — MFA & File Security Hardening
| Document | Purpose |
| :--- | :--- |
| [STAGE_7_2_FINAL_AUDIT.md](./security/STAGE_7_2_FINAL_AUDIT.md) | Complete Stage 7.2 audit covering MFA, file quarantine, ClamAV scanner adapter, webhook verification, file access inventory, Cloudinary, and regression results. |
| [STAGE_7_2_OPERATIONAL_CLOSURE_REPORT.md](./security/STAGE_7_2_OPERATIONAL_CLOSURE_REPORT.md) | Phase-by-phase closure status (Phases A–K) across tests, PostCSS, scanner, MFA, Cloudinary, cron/email, browser QA, and RLS. |
| [STAGE_7_2_LIVE_STAGING_QA_REPORT.md](./security/STAGE_7_2_LIVE_STAGING_QA_REPORT.md) | Live staging QA verification record and remaining manual checks. |
| [STAGE_7_2_FILE_SECURITY_INVENTORY.md](./security/STAGE_7_2_FILE_SECURITY_INVENTORY.md) | Repository-wide inventory of all HTTP file pathways and CLI scripts. |
| [STAGE_7_2_RISK_REGISTER_UPDATED.md](./security/STAGE_7_2_RISK_REGISTER_UPDATED.md) | Updated Stage 7.2 risk register (R-01 through R-08) with owners and closure criteria. |
| [STAGE_7_2_FINAL_RELEASE_GATE.md](./security/STAGE_7_2_FINAL_RELEASE_GATE.md) | Stage 7.2 staging vs. production release gate decisions. |

### Stage 7.1 & Supporting Assessments
| Document | Purpose |
| :--- | :--- |
| [STAGE_7_1_EXECUTIVE_SUMMARY.md](./security/STAGE_7_1_EXECUTIVE_SUMMARY.md) | Executive summary of Stage 7.1 security hardening. |
| [STAGE_7_1_SECURITY_AUDIT.md](./security/STAGE_7_1_SECURITY_AUDIT.md) | Detailed Stage 7.1 security audit findings. |
| [STAGE_7_1_RISK_REGISTER.md](./security/STAGE_7_1_RISK_REGISTER.md) | Historical Stage 7.1 risk register. |
| [STAGE_7_1_TEST_INVENTORY.md](./security/STAGE_7_1_TEST_INVENTORY.md) | Inventory of automated security verification suites. |
| [FILE_MALWARE_SCANNING_PLAN.md](./security/FILE_MALWARE_SCANNING_PLAN.md) | Architecture plan for external private malware scanning. |
| [MFA_IMPLEMENTATION_ASSESSMENT.md](./security/MFA_IMPLEMENTATION_ASSESSMENT.md) | TOTP MFA design and security assessment. |
| [PASSWORD_POLICY_ASSESSMENT.md](./security/PASSWORD_POLICY_ASSESSMENT.md) | Password hashing and policy assessment. |
| [POSTCSS_DEPENDENCY_ASSESSMENT.md](./security/POSTCSS_DEPENDENCY_ASSESSMENT.md) | Root vs. nested PostCSS dependency advisory assessment (R-05). |
| [NEXTJS_16_MIGRATION_PLAN.md](./security/NEXTJS_16_MIGRATION_PLAN.md) | Future upgrade planning for Next.js 16. |
| [RLS_STAGING_REHEARSAL.md](./security/RLS_STAGING_REHEARSAL.md) | Rehearsal guide for `prisma/rls/` Row-Level Security blueprints. |
| [PRODUCTION_RELEASE_CHECKLIST.md](./security/PRODUCTION_RELEASE_CHECKLIST.md) | Operational checklist for production launch. |

---

## Root Project Guides

- [../README.md](../README.md) — Project overview, architecture, setup, environment variables, security, and deployment guide.
- [../SETUP_GUIDE.md](../SETUP_GUIDE.md) — Step-by-step developer setup reference.
- [../STAGE_UPLOAD_GUIDE.md](../STAGE_UPLOAD_GUIDE.md) — Recruiter guide for multi-stage Excel candidate progression.
