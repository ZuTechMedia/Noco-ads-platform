import "server-only";
import { PrismaClient, type Prisma } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  bypass?: PrismaClient;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error"] : ["error"],
  });

export const bypassDb =
  globalForPrisma.bypass ??
  new PrismaClient({
    datasourceUrl: process.env.MIGRATE_URL,
    log: ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.bypass = bypassDb;
}

export type Tx = Prisma.TransactionClient;

export async function withTenant<T>(tenantId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  if (!tenantId) throw new Error("A tenant is required.");
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT set_config('TimeZone', 'UTC', true)`;
      await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
      return fn(tx);
    },
    { timeout: 20000 },
  );
}
