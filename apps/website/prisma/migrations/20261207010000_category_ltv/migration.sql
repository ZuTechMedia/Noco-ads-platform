ALTER TABLE "Category" ADD COLUMN "groupName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Category" ADD COLUMN "ltvScore" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Category" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "CategoryConflict" (
  "tenantId" TEXT NOT NULL,
  "categoryId" TEXT NOT NULL,
  "otherId" TEXT NOT NULL,
  CONSTRAINT "CategoryConflict_pkey" PRIMARY KEY ("categoryId", "otherId")
);

CREATE INDEX "CategoryConflict_tenantId_idx" ON "CategoryConflict"("tenantId");

ALTER TABLE "CategoryConflict" ADD CONSTRAINT "CategoryConflict_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CategoryConflict" ADD CONSTRAINT "CategoryConflict_otherId_fkey" FOREIGN KEY ("otherId") REFERENCES "Category"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TYPE "CategoryRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'DECLINED');

CREATE TABLE "CategoryRequest" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "marketId" TEXT,
  "businessName" TEXT NOT NULL,
  "contactName" TEXT NOT NULL DEFAULT '',
  "email" TEXT NOT NULL,
  "categoryName" TEXT NOT NULL,
  "note" TEXT NOT NULL DEFAULT '',
  "status" "CategoryRequestStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CategoryRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CategoryRequest_tenantId_status_idx" ON "CategoryRequest"("tenantId", "status");

ALTER TABLE "CategoryRequest" ADD CONSTRAINT "CategoryRequest_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CategoryRequest" ADD CONSTRAINT "CategoryRequest_marketId_fkey" FOREIGN KEY ("marketId") REFERENCES "Market"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CategoryConflict" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CategoryConflict" FORCE ROW LEVEL SECURITY;
ALTER TABLE "CategoryRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CategoryRequest" FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "CategoryConflict" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
CREATE POLICY tenant_isolation ON "CategoryRequest" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
