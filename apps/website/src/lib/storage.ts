import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

// Uploaded logos, rendered ads, social zips and printed PDFs.
//
// Vercel functions have a read-only filesystem, and nothing written to /tmp
// survives to the next request. On Vercel the bytes therefore live in the
// "StoredFile" table. Locally they stay under ./storage so development needs
// no extra setup. STORAGE_DRIVER=fs|db overrides the choice.
type Driver = "fs" | "db";

export function storageDriver(): Driver {
  const chosen = process.env.STORAGE_DRIVER;
  if (chosen === "fs" || chosen === "db") return chosen;
  return process.env.VERCEL ? "db" : "fs";
}

export function storageRoot() {
  return path.join(process.cwd(), "storage");
}

function safeKey(key: string) {
  if (!key || key.includes("..") || path.isAbsolute(key) || key.includes("\\")) throw new Error("Invalid storage key.");
  return key;
}

async function database() {
  const { prisma } = await import("@/lib/db");
  return prisma;
}

export async function saveBuffer(key: string, data: Buffer) {
  const safe = safeKey(key);
  if (storageDriver() === "db") {
    const prisma = await database();
    const bytes = new Uint8Array(data);
    await prisma.storedFile.upsert({
      where: { key: safe },
      create: { key: safe, bytes, size: bytes.byteLength },
      update: { bytes, size: bytes.byteLength },
    });
    return;
  }
  const full = path.join(storageRoot(), safe);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data);
}

export async function readBuffer(key: string): Promise<Buffer> {
  const safe = safeKey(key);
  if (storageDriver() === "db") {
    const prisma = await database();
    const row = await prisma.storedFile.findUnique({ where: { key: safe }, select: { bytes: true } });
    if (!row) throw new Error(`Stored file not found: ${safe}`);
    return Buffer.from(row.bytes);
  }
  return readFile(path.join(storageRoot(), safe));
}
