-- Additive migration for Unified Job Matching Intelligence Engine
-- Safe, backward-compatible: adds only nullable columns.

ALTER TABLE "CandidateProfile"
  ADD COLUMN IF NOT EXISTS "resumeText" TEXT,
  ADD COLUMN IF NOT EXISTS "resumeParsedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "resumeExtractedData" JSONB,
  ADD COLUMN IF NOT EXISTS "searchVectorText" TEXT;

ALTER TABLE "Job"
  ADD COLUMN IF NOT EXISTS "parsedRequirements" JSONB;

ALTER TABLE "ExternalCandidate"
  ADD COLUMN IF NOT EXISTS "qualification" TEXT,
  ADD COLUMN IF NOT EXISTS "resumeText" TEXT,
  ADD COLUMN IF NOT EXISTS "searchVectorText" TEXT;

-- GIN full-text search indexes for scalable candidate/resume search
CREATE INDEX IF NOT EXISTS "CandidateProfile_searchVectorText_fts_idx"
  ON "CandidateProfile"
  USING GIN (to_tsvector('english', COALESCE("searchVectorText", '')));

CREATE INDEX IF NOT EXISTS "ExternalCandidate_searchVectorText_fts_idx"
  ON "ExternalCandidate"
  USING GIN (to_tsvector('english', COALESCE("searchVectorText", '')));
