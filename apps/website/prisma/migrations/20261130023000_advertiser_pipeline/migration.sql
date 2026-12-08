ALTER TYPE "EmailKind" ADD VALUE 'ONBOARDING';
ALTER TYPE "EmailKind" ADD VALUE 'CREATIVE';
ALTER TYPE "EmailKind" ADD VALUE 'APPROVAL';
ALTER TYPE "EmailKind" ADD VALUE 'SOCIAL';

CREATE TYPE "OnboardingStatus" AS ENUM ('DRAFT', 'SUBMITTED');

ALTER TABLE "AdProduct" ADD COLUMN "stripeProductId" TEXT;
ALTER TABLE "AdProduct" ADD COLUMN "stripePriceId" TEXT;
ALTER TABLE "AdProduct" ADD COLUMN "stripeRecurringPriceId" TEXT;

ALTER TABLE "Creative" ADD COLUMN "palette" JSONB;

CREATE TABLE "Onboarding" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "placementId" TEXT NOT NULL,
  "advertiserId" TEXT NOT NULL,
  "status" "OnboardingStatus" NOT NULL DEFAULT 'DRAFT',
  "businessName" TEXT NOT NULL DEFAULT '',
  "legalName" TEXT NOT NULL DEFAULT '',
  "contactName" TEXT NOT NULL DEFAULT '',
  "email" TEXT NOT NULL DEFAULT '',
  "address" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL DEFAULT '',
  "website" TEXT NOT NULL DEFAULT '',
  "facebookUrl" TEXT NOT NULL DEFAULT '',
  "instagramUrl" TEXT NOT NULL DEFAULT '',
  "tiktokUrl" TEXT NOT NULL DEFAULT '',
  "linkedinUrl" TEXT NOT NULL DEFAULT '',
  "categoryIds" TEXT[],
  "slotKey" TEXT NOT NULL DEFAULT '',
  "offer" TEXT NOT NULL DEFAULT '',
  "logoKey" TEXT,
  "photoKeys" TEXT[],
  "scraped" JSONB,
  "invitedAt" TIMESTAMP(3),
  "submittedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Onboarding_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Onboarding_placementId_key" ON "Onboarding"("placementId");
CREATE INDEX "Onboarding_tenantId_idx" ON "Onboarding"("tenantId");

CREATE TABLE "BrandProfile" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "advertiserId" TEXT NOT NULL,
  "colors" JSONB NOT NULL,
  "fonts" JSONB NOT NULL,
  "tone" TEXT NOT NULL DEFAULT '',
  "layout" TEXT NOT NULL DEFAULT '',
  "imagery" TEXT NOT NULL DEFAULT '',
  "offerStyle" TEXT NOT NULL DEFAULT '',
  "notes" TEXT NOT NULL DEFAULT '',
  "adminOverride" BOOLEAN NOT NULL DEFAULT false,
  "learned" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BrandProfile_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BrandProfile_advertiserId_key" ON "BrandProfile"("advertiserId");
CREATE INDEX "BrandProfile_tenantId_idx" ON "BrandProfile"("tenantId");

CREATE TABLE "CreativeRevision" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "creativeId" TEXT NOT NULL,
  "author" TEXT NOT NULL,
  "note" TEXT NOT NULL,
  "variant" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CreativeRevision_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CreativeRevision_tenantId_creativeId_idx" ON "CreativeRevision"("tenantId", "creativeId");

CREATE TABLE "SocialPackage" (
  "id" TEXT NOT NULL,
  "tenantId" TEXT NOT NULL,
  "placementId" TEXT NOT NULL,
  "platforms" TEXT[],
  "schedule" TEXT NOT NULL DEFAULT '',
  "caption" TEXT NOT NULL DEFAULT '',
  "zipKey" TEXT,
  "status" TEXT NOT NULL DEFAULT 'WAITING',
  "error" TEXT NOT NULL DEFAULT '',
  "emailedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SocialPackage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SocialPackage_placementId_key" ON "SocialPackage"("placementId");
CREATE INDEX "SocialPackage_tenantId_idx" ON "SocialPackage"("tenantId");

ALTER TABLE "Onboarding" ADD CONSTRAINT "Onboarding_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Onboarding" ADD CONSTRAINT "Onboarding_placementId_fkey" FOREIGN KEY ("placementId") REFERENCES "Placement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BrandProfile" ADD CONSTRAINT "BrandProfile_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BrandProfile" ADD CONSTRAINT "BrandProfile_advertiserId_fkey" FOREIGN KEY ("advertiserId") REFERENCES "Advertiser"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CreativeRevision" ADD CONSTRAINT "CreativeRevision_creativeId_fkey" FOREIGN KEY ("creativeId") REFERENCES "Creative"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CreativeRevision" ADD CONSTRAINT "CreativeRevision_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SocialPackage" ADD CONSTRAINT "SocialPackage_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SocialPackage" ADD CONSTRAINT "SocialPackage_placementId_fkey" FOREIGN KEY ("placementId") REFERENCES "Placement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Onboarding" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Onboarding" FORCE ROW LEVEL SECURITY;
ALTER TABLE "BrandProfile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "BrandProfile" FORCE ROW LEVEL SECURITY;
ALTER TABLE "CreativeRevision" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CreativeRevision" FORCE ROW LEVEL SECURITY;
ALTER TABLE "SocialPackage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SocialPackage" FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "Onboarding" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
CREATE POLICY tenant_isolation ON "BrandProfile" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
CREATE POLICY tenant_isolation ON "CreativeRevision" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
CREATE POLICY tenant_isolation ON "SocialPackage" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
