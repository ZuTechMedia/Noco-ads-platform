-- QR codes on ads are optional; off unless the advertiser asks for one.
ALTER TABLE "Onboarding" ADD COLUMN IF NOT EXISTS "includeQr" BOOLEAN NOT NULL DEFAULT false;
