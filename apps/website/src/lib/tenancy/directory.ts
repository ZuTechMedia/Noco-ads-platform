import { prisma } from "@/lib/db";
import type { DirectoryTenant } from "@/lib/tenancy/hosts";

export async function loadDirectory(): Promise<DirectoryTenant[]> {
  const rows = await prisma.$queryRaw<Array<{ directory: DirectoryTenant[] | null }>>`
    SELECT list_directory() AS directory
  `;
  const directory = rows[0]?.directory;
  return Array.isArray(directory) ? directory : [];
}
