import { access } from "node:fs/promises";

if (process.env.RESTORE_ISOLATED !== "1" || !process.env.RESTORE_SOURCE_BACKUP_ID || !process.env.RESTORE_DATABASE_URL || process.env.RESTORE_EXPECTED_MARKERS === undefined) throw new Error("Restore replay requires isolation, backup ID, target database and expected marker count");
if (await access(".env.local").then(() => true, () => false)) process.loadEnvFile(".env.local");
let active: URL, target: URL;
try {
  active = new URL(process.env.DATABASE_URL ?? "");
  target = new URL(process.env.RESTORE_DATABASE_URL);
  if (!active.protocol.startsWith("postgres") || !target.protocol.startsWith("postgres")) throw new Error();
} catch { throw new Error("Invalid database connection configuration"); }
if (active.hostname === target.hostname && (active.port || "5432") === (target.port || "5432") && active.pathname === target.pathname) throw new Error("Restore target must differ from active database");
const expectedMarkers = Number(process.env.RESTORE_EXPECTED_MARKERS);
if (!Number.isSafeInteger(expectedMarkers) || expectedMarkers < 0) throw new Error("Invalid expected marker count");
process.env.DATABASE_URL = target.toString();
const { replayDeletionMarkers } = await import("../src/modules/privacy/retention");
const { pool } = await import("../src/db/client");
try {
  const connections = await pool.query<{ count: number }>("SELECT count(*)::int AS count FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid()");
  if (connections.rows[0].count > 0) throw new Error("Restore target has other active connections");
  const result = await replayDeletionMarkers(undefined, expectedMarkers);
  process.stdout.write(`${JSON.stringify({ backupId: process.env.RESTORE_SOURCE_BACKUP_ID, ...result, verifiedAt: new Date().toISOString() })}\n`);
} finally { await pool.end(); }
