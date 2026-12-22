-- Additive migration: File Quarantine & Malware Scan Lifecycle (Stage 7.2 Checkpoint 3)
-- DO NOT run automatically against production. Test on isolated staging first.

DO $$ BEGIN
  CREATE TYPE "FileScanStatus" AS ENUM (
    'PENDING_SCAN',
    'CLEAN',
    'QUARANTINED',
    'SCAN_FAILED',
    'LEGACY_UNSCANNED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "FileScanRecord" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "resourceType" TEXT NOT NULL,
  "resourceId" TEXT,
  "publicId" TEXT NOT NULL,
  "originalFilename" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "sha256Checksum" TEXT NOT NULL,
  "status" "FileScanStatus" NOT NULL DEFAULT 'PENDING_SCAN',
  "scannerName" TEXT,
  "scannerVersion" TEXT,
  "scannedAt" TIMESTAMP(3),
  "resultMetadata" JSONB,
  "retryCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FileScanRecord_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "FileScanRecord_publicId_key"
  ON "FileScanRecord"("publicId");
CREATE INDEX IF NOT EXISTS "FileScanRecord_ownerId_idx"
  ON "FileScanRecord"("ownerId");
CREATE INDEX IF NOT EXISTS "FileScanRecord_status_idx"
  ON "FileScanRecord"("status");
CREATE INDEX IF NOT EXISTS "FileScanRecord_sha256Checksum_idx"
  ON "FileScanRecord"("sha256Checksum");
CREATE INDEX IF NOT EXISTS "FileScanRecord_resourceType_resourceId_idx"
  ON "FileScanRecord"("resourceType", "resourceId");
