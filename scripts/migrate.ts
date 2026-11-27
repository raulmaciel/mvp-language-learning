import { readFile, readdir, access } from "node:fs/promises";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { Client } from "pg";

if (await access(".env.local").then(() => true, () => false)) process.loadEnvFile(".env.local");
const url = process.env.DATABASE_MIGRATOR_URL;
if (!url) throw new Error("DATABASE_MIGRATOR_URL is required");
const client = new Client({ connectionString: url });
await client.connect();
try {
  await client.query("SELECT pg_advisory_lock(20261126)");
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()
  )`);
  await client.query(`DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'idiomas_app') THEN
      REVOKE ALL ON schema_migrations FROM idiomas_app;
    END IF;
  END $$`);
  const directory = resolve("src/db/migrations");
  for (const name of (await readdir(directory)).filter((file) => /^\d+_.+\.sql$/.test(file)).sort()) {
    const sql = await readFile(resolve(directory, name), "utf8");
    const checksum = createHash("sha256").update(sql).digest("hex");
    const existing = await client.query<{ checksum: string }>("SELECT checksum FROM schema_migrations WHERE name=$1", [name]);
    if (existing.rows.length) {
      if (existing.rows[0].checksum !== checksum) throw new Error(`Migration changed: ${name}`);
      continue;
    }
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)", [name, checksum]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
    process.stdout.write(`Applied ${name}\n`);
  }
} finally {
  await client.query("SELECT pg_advisory_unlock(20261126)");
  await client.end();
}
