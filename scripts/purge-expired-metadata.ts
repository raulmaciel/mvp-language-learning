import { access } from "node:fs/promises";

if (await access(".env.local").then(() => true, () => false)) process.loadEnvFile(".env.local");
const { purgeExpiredMetadata } = await import("../src/modules/privacy/retention");
const { pool } = await import("../src/db/client");
try { process.stdout.write(`${JSON.stringify(await purgeExpiredMetadata())}\n`); }
finally { await pool.end(); }
