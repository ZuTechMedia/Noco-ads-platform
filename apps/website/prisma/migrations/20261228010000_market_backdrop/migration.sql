-- A wide local photo shown faded behind each market's home page, with a credit line when its license needs one.
ALTER TABLE "Market" ADD COLUMN IF NOT EXISTS "backdropUrl" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Market" ADD COLUMN IF NOT EXISTS "backdropCredit" TEXT NOT NULL DEFAULT '';

-- Launch photos for the four live markets (files in public/backdrops). Only fills markets that have none yet.
UPDATE "Market" SET "backdropUrl" = '/backdrops/old-town.jpg',
  "backdropCredit" = 'Photo: Jeffrey Beall, CC BY 4.0 (creativecommons.org/licenses/by/4.0), via Wikimedia Commons; resized and faded'
  WHERE "slug" = 'old-town' AND "backdropUrl" = '';
UPDATE "Market" SET "backdropUrl" = '/backdrops/foothills.jpg' WHERE "slug" = 'foothills' AND "backdropUrl" = '';
UPDATE "Market" SET "backdropUrl" = '/backdrops/harmony.jpg' WHERE "slug" = 'harmony' AND "backdropUrl" = '';
UPDATE "Market" SET "backdropUrl" = '/backdrops/ram.jpg' WHERE "slug" = 'ram' AND "backdropUrl" = '';
