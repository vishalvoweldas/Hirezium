-- Additive migration for Unified Job Matching Intelligence hardening
-- Adds resumeParseStatus and MatchingFeedback table (no destructive changes).

ALTER TABLE "CandidateProfile"
  ADD COLUMN IF NOT EXISTS "resumeParseStatus" TEXT;

CREATE TABLE IF NOT EXISTS "MatchingFeedback" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "candidateSource" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "reviewerId" TEXT NOT NULL,
  "reviewerRole" TEXT NOT NULL,
  "verdict" TEXT NOT NULL,
  "note" TEXT,
  "matchScore" INTEGER,
  "eligibility" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MatchingFeedback_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "MatchingFeedback_jobId_candidateSource_candidateId_reviewerId_key"
  ON "MatchingFeedback"("jobId", "candidateSource", "candidateId", "reviewerId");
CREATE INDEX IF NOT EXISTS "MatchingFeedback_jobId_idx" ON "MatchingFeedback"("jobId");
CREATE INDEX IF NOT EXISTS "MatchingFeedback_reviewerId_idx" ON "MatchingFeedback"("reviewerId");
CREATE INDEX IF NOT EXISTS "MatchingFeedback_verdict_idx" ON "MatchingFeedback"("verdict");
