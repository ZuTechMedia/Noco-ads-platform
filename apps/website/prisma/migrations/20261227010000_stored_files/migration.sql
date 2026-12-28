-- Uploaded and generated files. Vercel functions cannot write to disk.
CREATE TABLE IF NOT EXISTS "StoredFile" (
    "key" TEXT NOT NULL,
    "bytes" BYTEA NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "StoredFile_pkey" PRIMARY KEY ("key")
);

-- The runtime role reads and writes files outside a tenant transaction.
-- Keys are generated on the server from placement and issue ids.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'noco_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON "StoredFile" TO noco_app;
  END IF;
END $$;
