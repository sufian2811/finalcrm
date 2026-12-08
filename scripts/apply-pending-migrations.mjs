/**
 * Apply pending Supabase SQL migrations to the remote database.
 *
 * Usage:
 *   set SUPABASE_DB_PASSWORD=your-database-password
 *   node scripts/apply-pending-migrations.mjs
 *
 * Find the password in Supabase Dashboard → Project Settings → Database.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, "..");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const dbPassword = process.env.SUPABASE_DB_PASSWORD ?? process.argv[2] ?? "";
const projectRef = supabaseUrl.replace(/^https:\/\//, "").split(".")[0];

if (!projectRef || !dbPassword) {
  console.error(
    "Missing Supabase database password.\n" +
      "Set SUPABASE_DB_PASSWORD or pass it as the first argument.\n" +
      "Supabase Dashboard → Project Settings → Database → Database password",
  );
  process.exit(1);
}

const migrationFiles = [
  "20260801100000_lead_status_call_outcomes.sql",
  "20260802100000_lead_query_indexes.sql",
];

const connectionCandidates = [
  `postgresql://postgres.${projectRef}:${encodeURIComponent(dbPassword)}@aws-0-ap-south-1.pooler.supabase.com:6543/postgres`,
  `postgresql://postgres.${projectRef}:${encodeURIComponent(dbPassword)}@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres`,
  `postgresql://postgres.${projectRef}:${encodeURIComponent(dbPassword)}@aws-0-eu-central-1.pooler.supabase.com:6543/postgres`,
  `postgresql://postgres:${encodeURIComponent(dbPassword)}@db.${projectRef}.supabase.co:5432/postgres`,
];

async function runMigration(client, fileName) {
  const sql = readFileSync(join(projectRoot, "supabase", "migrations", fileName), "utf8");
  console.log(`Applying ${fileName}...`);
  await client.query(sql);
  console.log(`Applied ${fileName}`);
}

async function main() {
  let lastError = null;

  for (const connectionString of connectionCandidates) {
    const client = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      console.log("Connected to Supabase Postgres.");
      for (const fileName of migrationFiles) {
        await runMigration(client, fileName);
      }
      await client.end();
      console.log("All pending migrations applied.");
      return;
    } catch (error) {
      lastError = error;
      try {
        await client.end();
      } catch {
        // ignore cleanup errors
      }
    }
  }

  console.error("Unable to connect or apply migrations:", lastError?.message ?? lastError);
  process.exit(1);
}

main();
