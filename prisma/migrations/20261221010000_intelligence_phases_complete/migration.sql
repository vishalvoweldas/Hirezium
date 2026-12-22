-- AlterTable
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "emailVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "emailVerifiedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "emailVerificationTokenHash" TEXT,
ADD COLUMN IF NOT EXISTS "emailVerificationExpiresAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "emailVerificationRequestedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Application" ADD COLUMN IF NOT EXISTS "bulkCampaignId" TEXT;

-- AlterTable
ALTER TABLE "EmailNotification" ADD COLUMN IF NOT EXISTS "externalCandidateId" TEXT,
ADD COLUMN IF NOT EXISTS "recipientSource" TEXT,
ADD COLUMN IF NOT EXISTS "lockedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "lockedBy" TEXT;

-- AlterTable
ALTER TABLE "BulkEmailCampaign" ADD COLUMN IF NOT EXISTS "jobId" TEXT,
ADD COLUMN IF NOT EXISTS "isDraft" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS "recipientSnapshot" JSONB,
ADD COLUMN IF NOT EXISTS "selectedCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "eligibleCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "excludedCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS "lastProcessedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE IF NOT EXISTS "CampaignTrackingEvent" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "notificationId" TEXT,
    "jobId" TEXT,
    "recipientKey" TEXT,
    "eventType" TEXT NOT NULL,
    "targetUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignTrackingEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "User_emailVerificationTokenHash_key" ON "User"("emailVerificationTokenHash");
CREATE INDEX IF NOT EXISTS "Application_bulkCampaignId_idx" ON "Application"("bulkCampaignId");
CREATE INDEX IF NOT EXISTS "BulkEmailCampaign_jobId_idx" ON "BulkEmailCampaign"("jobId");
CREATE INDEX IF NOT EXISTS "CampaignTrackingEvent_campaignId_eventType_idx" ON "CampaignTrackingEvent"("campaignId", "eventType");
CREATE INDEX IF NOT EXISTS "CampaignTrackingEvent_jobId_idx" ON "CampaignTrackingEvent"("jobId");
CREATE INDEX IF NOT EXISTS "CampaignTrackingEvent_recipientKey_idx" ON "CampaignTrackingEvent"("recipientKey");
