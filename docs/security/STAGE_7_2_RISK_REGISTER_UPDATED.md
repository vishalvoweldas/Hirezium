# Hirezium — Stage 7.2 Updated Risk Register

| ID | Finding | Severity | Status | Evidence / Notes | Owner | Closure Criteria |
|---|---|---|---|---|---|---|
| **R-01** | No live private malware scanner | **High** | **BLOCKED** | Adapter + fail-closed gates verified (`16/16` mock TCP, `7/7` route gate); no real ClamAV worker deployed | Infra / Product Owner | Real ClamAV worker passing EICAR + clean file tests in staging |
| **R-02** | Browser QA & CSP Report-Only review incomplete | **Medium** | **PENDING** | Automated HTTP/CSRF/cookie tests pass; manual browser pass pending | QA / Frontend Lead | Desktop + mobile QA across 3 roles + CSP report reviewed |
| **R-03** | Neon RLS rehearsal incomplete | **Medium** | **BLOCKED** | Blueprints in `prisma/rls/001` & `002` unapplied | Backend / DB Lead | Verified on isolated Neon branch with `NOBYPASSRLS` role |
| **R-04** | Cloudinary & cron-email staging round-trip incomplete | **Medium** | **PENDING** | Unit tests + live SMTP handshake pass | Backend Lead | 1 staging asset round-trip + 1 test-inbox cron run |
| **R-05** | Nested PostCSS advisories (`8.4.31` inside `next@15.5.31`) | **Low** *(build-time)* | **OPEN — ACCEPTED RISK** | Root `postcss@8.5.34` patched; scoped override failed with `ELSPROBLEMS` and was reverted | Tech Lead | Next.js 16 migration (verify actual tree post-upgrade) |
| **R-06** | Upstash regression test isolation (`verify-security-stage3.ts`) | **Low** | **CLOSED** | Unit script isolated from live Redis; full suite re-run passing | QA / Security Lead | Resolved in Stage 7.2 Operational Closure |
| **R-07** | Repository-wide file inventory | **Low** | **CLOSED** | All HTTP routes gated; 1 CLI tool (`backfill-resumes.ts`) documented | Backend Lead | Complete in `STAGE_7_2_FILE_SECURITY_INVENTORY.md` |
| **R-08** | Staging migration sequence (`20261222020000` & `20261222030000`) | **Medium** | **PENDING** | `prisma validate` passed (14 ordered additive migrations) | Backend / DB Lead | Rehearsed via `prisma migrate deploy` on isolated staging DB |
| **COMP-01** | Vercel Hobby commercial-use restriction | **High** *(compliance / ToS)* | **OWNER-ACCEPTED PLATFORM COMPLIANCE RISK — UNRESOLVED** | Owner explicitly chose to retain the existing Vercel Hobby plan (no upgrade to Pro, no migration to another host). Not fixed, resolved, or compliant under Vercel Terms of Service. | Project Owner | Re-evaluate plan/host compliance if commercial Terms of Service enforcement or business requirements change |
