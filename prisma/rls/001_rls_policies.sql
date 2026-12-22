-- =============================================================================
-- Hirezium PostgreSQL Row-Level Security (RLS) Policy Blueprint
-- =============================================================================
-- DO NOT run blindly against production. Test first in an isolated Neon branch
-- with a dedicated non-owner runtime role (see 002_least_privilege_roles.sql).
--
-- Transaction-scoped context (safe for Neon PgBouncer/pooled connections):
--   BEGIN;
--   SELECT set_config('app.current_user_id', '<userId>', true);
--   SELECT set_config('app.current_user_role', '<CANDIDATE|RECRUITER|ADMIN>', true);
--   ... queries ...
--   COMMIT;
--
-- NOTE: The 3rd argument `true` makes the setting strictly transaction-local,
-- preventing tenant/user context leakage across pooled connections.
-- =============================================================================

-- Helper expressions (inlined for portability across Postgres versions)
--   current_setting('app.current_user_id', true)
--   current_setting('app.current_user_role', true)

-- 1. CandidateProfile: Owner or ADMIN only
ALTER TABLE "CandidateProfile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CandidateProfile" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS candidate_profile_owner_or_admin ON "CandidateProfile";
CREATE POLICY candidate_profile_owner_or_admin ON "CandidateProfile"
    USING (
        current_setting('app.current_user_role', true) = 'ADMIN'
        OR "userId" = current_setting('app.current_user_id', true)
    )
    WITH CHECK (
        current_setting('app.current_user_role', true) = 'ADMIN'
        OR "userId" = current_setting('app.current_user_id', true)
    );

-- 2. RecruiterProfile: Owner or ADMIN only
ALTER TABLE "RecruiterProfile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RecruiterProfile" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS recruiter_profile_owner_or_admin ON "RecruiterProfile";
CREATE POLICY recruiter_profile_owner_or_admin ON "RecruiterProfile"
    USING (
        current_setting('app.current_user_role', true) = 'ADMIN'
        OR "userId" = current_setting('app.current_user_id', true)
    )
    WITH CHECK (
        current_setting('app.current_user_role', true) = 'ADMIN'
        OR "userId" = current_setting('app.current_user_id', true)
    );

-- 3. Job: Public read for active non-archived non-expired jobs; write by owner or ADMIN
ALTER TABLE "Job" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Job" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS job_public_read ON "Job";
CREATE POLICY job_public_read ON "Job"
    FOR SELECT
    USING (
        current_setting('app.current_user_role', true) = 'ADMIN'
        OR "recruiterId" = current_setting('app.current_user_id', true)
        OR (
            "isActive" = true
            AND "archivedAt" IS NULL
            AND ("deadline" IS NULL OR "deadline" >= NOW())
        )
    );

DROP POLICY IF EXISTS job_owner_or_admin_write ON "Job";
CREATE POLICY job_owner_or_admin_write ON "Job"
    FOR ALL
    USING (
        current_setting('app.current_user_role', true) = 'ADMIN'
        OR "recruiterId" = current_setting('app.current_user_id', true)
    )
    WITH CHECK (
        current_setting('app.current_user_role', true) = 'ADMIN'
        OR "recruiterId" = current_setting('app.current_user_id', true)
    );

-- 4. Application: Candidate (own), Recruiter (own job), or ADMIN
ALTER TABLE "Application" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Application" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS application_scoped_access ON "Application";
CREATE POLICY application_scoped_access ON "Application"
    USING (
        current_setting('app.current_user_role', true) = 'ADMIN'
        OR "candidateId" = current_setting('app.current_user_id', true)
        OR EXISTS (
            SELECT 1 FROM "Job" j
            WHERE j."id" = "Application"."jobId"
              AND j."recruiterId" = current_setting('app.current_user_id', true)
        )
    )
    WITH CHECK (
        current_setting('app.current_user_role', true) = 'ADMIN'
        OR "candidateId" = current_setting('app.current_user_id', true)
        OR EXISTS (
            SELECT 1 FROM "Job" j
            WHERE j."id" = "Application"."jobId"
              AND j."recruiterId" = current_setting('app.current_user_id', true)
        )
    );

-- 5. SavedJob: Strictly owner or ADMIN
ALTER TABLE "SavedJob" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SavedJob" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS saved_job_owner_or_admin ON "SavedJob";
CREATE POLICY saved_job_owner_or_admin ON "SavedJob"
    USING (
        current_setting('app.current_user_role', true) = 'ADMIN'
        OR "candidateId" = current_setting('app.current_user_id', true)
    )
    WITH CHECK (
        current_setting('app.current_user_role', true) = 'ADMIN'
        OR "candidateId" = current_setting('app.current_user_id', true)
    );

-- 6. ExternalCandidate: Strictly ADMIN only (isolated from registered users & recruiters)
ALTER TABLE "ExternalCandidate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ExternalCandidate" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS external_candidate_admin_only ON "ExternalCandidate";
CREATE POLICY external_candidate_admin_only ON "ExternalCandidate"
    USING (current_setting('app.current_user_role', true) = 'ADMIN')
    WITH CHECK (current_setting('app.current_user_role', true) = 'ADMIN');

-- 7. ExternalCandidateAuditLog: Strictly ADMIN only
ALTER TABLE "ExternalCandidateAuditLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ExternalCandidateAuditLog" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS external_audit_admin_only ON "ExternalCandidateAuditLog";
CREATE POLICY external_audit_admin_only ON "ExternalCandidateAuditLog"
    USING (current_setting('app.current_user_role', true) = 'ADMIN')
    WITH CHECK (current_setting('app.current_user_role', true) = 'ADMIN');

-- 8. BulkEmailCampaign: Creator or ADMIN only
ALTER TABLE "BulkEmailCampaign" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BulkEmailCampaign" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS bulk_campaign_owner_or_admin ON "BulkEmailCampaign";
CREATE POLICY bulk_campaign_owner_or_admin ON "BulkEmailCampaign"
    USING (
        current_setting('app.current_user_role', true) = 'ADMIN'
        OR "createdById" = current_setting('app.current_user_id', true)
    )
    WITH CHECK (
        current_setting('app.current_user_role', true) = 'ADMIN'
        OR "createdById" = current_setting('app.current_user_id', true)
    );
