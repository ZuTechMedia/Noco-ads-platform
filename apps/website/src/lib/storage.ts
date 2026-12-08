import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

export function storageRoot() {
  return path.join(process.cwd(), "storage");
}

function safeKey(key: string) {
  if (!key || key.includes("..") || path.isAbsolute(key)) throw new Error("Invalid storage key.");
  return key;
}

export async function saveBuffer(key: string, data: Buffer) {
  const full = path.join(storageRoot(), safeKey(key));
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data);
}

export async function readBuffer(key: string) {
  return readFile(path.join(storageRoot(), safeKey(key)));
}
