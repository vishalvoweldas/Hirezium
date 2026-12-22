-- CreateEnum
CREATE TYPE "ExternalCandidateStatus" AS ENUM ('UNREGISTERED', 'LINK_PENDING', 'REGISTERED');

-- CreateTable
CREATE TABLE "ExternalCandidateImportBatch" (
    "id" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileHash" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'EXCEL_IMPORT',
    "importedById" TEXT NOT NULL,
    "totalRows" INTEGER NOT NULL DEFAULT 0,
    "insertedCount" INTEGER NOT NULL DEFAULT 0,
    "duplicateCount" INTEGER NOT NULL DEFAULT 0,
    "invalidCount" INTEGER NOT NULL DEFAULT 0,
    "skippedCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExternalCandidateImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalCandidate" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "rawEmail" TEXT,
    "firstName" TEXT,
    "middleName" TEXT,
    "lastName" TEXT,
    "fullName" TEXT,
    "phone" TEXT,
    "city" TEXT,
    "state" TEXT,
    "country" TEXT,
    "location" TEXT,
    "experience" DOUBLE PRECISION,
    "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "currentCompany" TEXT,
    "currentRole" TEXT,
    "source" TEXT NOT NULL DEFAULT 'EXCEL_IMPORT',
    "status" "ExternalCandidateStatus" NOT NULL DEFAULT 'UNREGISTERED',
    "contactPermission" BOOLEAN NOT NULL DEFAULT false,
    "permissionBasis" TEXT,
    "unsubscribed" BOOLEAN NOT NULL DEFAULT false,
    "unsubscribedAt" TIMESTAMP(3),
    "unsubscribeToken" TEXT,
    "suppressedReason" TEXT,
    "linkedUserId" TEXT,
    "linkedAt" TIMESTAMP(3),
    "importBatchId" TEXT,
    "rawMetadata" JSONB,
    "lastCampaignId" TEXT,
    "lastContactedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExternalCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExternalCandidateAuditLog" (
    "id" TEXT NOT NULL,
    "externalCandidateId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "actorId" TEXT,
    "actorRole" TEXT,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExternalCandidateAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ExternalCandidateImportBatch_importedById_idx" ON "ExternalCandidateImportBatch"("importedById");

-- CreateIndex
CREATE INDEX "ExternalCandidateImportBatch_fileHash_idx" ON "ExternalCandidateImportBatch"("fileHash");

-- CreateIndex
CREATE INDEX "ExternalCandidateImportBatch_createdAt_idx" ON "ExternalCandidateImportBatch"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalCandidate_email_key" ON "ExternalCandidate"("email");

-- CreateIndex
CREATE UNIQUE INDEX "ExternalCandidate_unsubscribeToken_key" ON "ExternalCandidate"("unsubscribeToken");

-- CreateIndex
CREATE INDEX "ExternalCandidate_status_idx" ON "ExternalCandidate"("status");

-- CreateIndex
CREATE INDEX "ExternalCandidate_city_idx" ON "ExternalCandidate"("city");

-- CreateIndex
CREATE INDEX "ExternalCandidate_experience_idx" ON "ExternalCandidate"("experience");

-- CreateIndex
CREATE INDEX "ExternalCandidate_importBatchId_idx" ON "ExternalCandidate"("importBatchId");

-- CreateIndex
CREATE INDEX "ExternalCandidate_linkedUserId_idx" ON "ExternalCandidate"("linkedUserId");

-- CreateIndex
CREATE INDEX "ExternalCandidate_contactPermission_unsubscribed_idx" ON "ExternalCandidate"("contactPermission", "unsubscribed");

-- CreateIndex
CREATE INDEX "ExternalCandidateAuditLog_externalCandidateId_idx" ON "ExternalCandidateAuditLog"("externalCandidateId");

-- CreateIndex
CREATE INDEX "ExternalCandidateAuditLog_action_idx" ON "ExternalCandidateAuditLog"("action");

-- CreateIndex
CREATE INDEX "ExternalCandidateAuditLog_createdAt_idx" ON "ExternalCandidateAuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "ExternalCandidate" ADD CONSTRAINT "ExternalCandidate_importBatchId_fkey" FOREIGN KEY ("importBatchId") REFERENCES "ExternalCandidateImportBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalCandidate" ADD CONSTRAINT "ExternalCandidate_linkedUserId_fkey" FOREIGN KEY ("linkedUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExternalCandidateAuditLog" ADD CONSTRAINT "ExternalCandidateAuditLog_externalCandidateId_fkey" FOREIGN KEY ("externalCandidateId") REFERENCES "ExternalCandidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
