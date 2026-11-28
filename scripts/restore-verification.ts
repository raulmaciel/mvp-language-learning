import { access } from "node:fs/promises";

if (process.env.RESTORE_ISOLATED !== "1" || !process.env.RESTORE_SOURCE_BACKUP_ID) throw new Error("Restore replay requires an isolated restore and a backup ID");
if (await access(".env.local").then(() => true, () => false)) process.loadEnvFile(".env.local");
const { replayDeletionMarkers } = await import("../src/modules/privacy/retention");
const { pool } = await import("../src/db/client");
try {
  const result = await replayDeletionMarkers();
  process.stdout.write(`${JSON.stringify({ backupId: process.env.RESTORE_SOURCE_BACKUP_ID, ...result, verifiedAt: new Date().toISOString() })}\n`);
} finally { await pool.end(); }
