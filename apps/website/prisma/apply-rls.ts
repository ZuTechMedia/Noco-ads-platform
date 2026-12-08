import { config } from "dotenv";
import { spawnSync } from "child_process";

config();

const url = process.env.MIGRATE_URL;
if (!url) {
  console.error("MIGRATE_URL is required.");
  process.exit(1);
}

const result = spawnSync("psql", [url, "-v", "ON_ERROR_STOP=1", "-f", "prisma/rls.sql"], { stdio: "inherit" });
process.exit(result.status ?? 1);
