DO $$ BEGIN
  ALTER TYPE "IssueStatus" ADD VALUE IF NOT EXISTS 'APPROVED';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TYPE "IssueStatus" ADD VALUE IF NOT EXISTS 'SENT_TO_PRINT';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TYPE "WaitlistStatus" ADD VALUE IF NOT EXISTS 'OFFERED';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TYPE "WaitlistStatus" ADD VALUE IF NOT EXISTS 'DECLINED';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "RenewalStatus" AS ENUM ('HELD', 'COMMITTED', 'RELEASED', 'OFFERED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Issue" ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP(3);
ALTER TABLE "Issue" ADD COLUMN IF NOT EXISTS "approvedBy" TEXT;
ALTER TABLE "Issue" ADD COLUMN IF NOT EXISTS "sentToPrintAt" TIMESTAMP(3);
ALTER TABLE "Issue" ADD COLUMN IF NOT EXISTS "printPdfKey" TEXT;

ALTER TABLE "Placement" ADD COLUMN IF NOT EXISTS "comped" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "CategoryRenewal" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "marketId" TEXT NOT NULL,
  "categoryId" TEXT NOT NULL,
  "advertiserId" TEXT NOT NULL,
  "sourcePlacementId" TEXT NOT NULL,
  "nextIssueId" TEXT NOT NULL,
  "status" "RenewalStatus" NOT NULL DEFAULT 'HELD',
  "deadline" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CategoryRenewal_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CategoryRenewal_nextIssueId_categoryId_key" ON "CategoryRenewal"("nextIssueId", "categoryId");
CREATE INDEX IF NOT EXISTS "CategoryRenewal_tenantId_status_idx" ON "CategoryRenewal"("tenantId", "status");

DO $$ BEGIN
  ALTER TABLE "CategoryRenewal" ADD CONSTRAINT "CategoryRenewal_nextIssueId_fkey" FOREIGN KEY ("nextIssueId") REFERENCES "Issue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "CategoryRenewal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CategoryRenewal" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "CategoryRenewal";
CREATE POLICY tenant_isolation ON "CategoryRenewal" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
