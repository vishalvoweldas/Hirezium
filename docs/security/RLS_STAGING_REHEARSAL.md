# Hirezium — PostgreSQL RLS Staging Rehearsal Guide

**Status:** **BLOCKED** *(Requires isolated non-production Neon branch + separate `NOBYPASSRLS` runtime role — R-03)*  
**Do NOT run RLS SQL or migrations against production without completing this rehearsal.**

## Existing Blueprints (Unapplied)

- `prisma/rls/002_least_privilege_roles.sql` — creates `hirezium_app_runtime` (`NOSUPERUSER`, `NOBYPASSRLS`, no DDL, no `TRUNCATE`).
- `prisma/rls/001_rls_policies.sql` — enables `ENABLE` + `FORCE ROW LEVEL SECURITY` on 8 tables (`CandidateProfile`, `RecruiterProfile`, `Job`, `Application`, `SavedJob`, `ExternalCandidate`, `ExternalCandidateAuditLog`, `BulkEmailCampaign`) using transaction-scoped `current_setting('app.current_user_id', true)` and `current_setting('app.current_user_role', true)`.

## Rehearsal Steps on Isolated Neon Branch

1. Create a fresh Neon branch cloned from staging (never production).
2. Connect via direct (non-pooled) owner URL and run `002_least_privilege_roles.sql` (replace password placeholder via secret manager).
3. Run `001_rls_policies.sql`.
4. Point staging app `DATABASE_URL` to the pooled URL using `hirezium_app_runtime`.
5. Wrap tenant-scoped Prisma operations in `prisma.$transaction(async (tx) => { await tx.$executeRaw\`SELECT set_config('app.current_user_id', ${userId}, true)\`; ... })`.
6. Execute mandatory isolation tests:
   - Candidate A cannot read/update/delete Candidate B's `CandidateProfile` or `Application`.
   - Recruiter A cannot read/update Recruiter B's `Job` or applicants.
   - Missing context (`NULL`) returns `0` rows on all private tables.
   - Concurrent transactions on pooled connections do not leak user/role context.
   - `ExternalCandidate` inaccessible to `CANDIDATE` and `RECRUITER`.
   - Public `Job` listing still returns only active, non-archived, non-expired jobs.
7. Rehearse rollback: `ALTER TABLE "<Table>" DISABLE ROW LEVEL SECURITY;` (documented per table).
