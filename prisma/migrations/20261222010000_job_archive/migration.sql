-- Additive migration for Job archive state
ALTER TABLE "Job"
  ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "Job_archivedAt_idx" ON "Job"("archivedAt");
