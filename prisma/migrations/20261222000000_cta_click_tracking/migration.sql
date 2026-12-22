-- Additive migration for per-CTA click tracking breakdown in CampaignTrackingEvent

ALTER TABLE "CampaignTrackingEvent"
  ADD COLUMN IF NOT EXISTS "ctaId" TEXT,
  ADD COLUMN IF NOT EXISTS "ctaLabel" TEXT;

CREATE INDEX IF NOT EXISTS "CampaignTrackingEvent_campaignId_ctaId_idx"
  ON "CampaignTrackingEvent"("campaignId", "ctaId");
