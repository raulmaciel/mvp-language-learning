import { access } from "node:fs/promises";
import { randomBytes, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { Client } from "pg";
import { CreateBucketCommand, DeleteBucketCommand, DeleteObjectsCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";

if (await access(".env.local").then(() => true, () => false)) process.loadEnvFile(".env.local");
const migratorUrl = new URL(process.env.DATABASE_MIGRATOR_URL ?? "");
const appUrl = new URL(process.env.DATABASE_URL ?? "");
const ledgerEndpoint = new URL(process.env.DELETION_LEDGER_ENDPOINT ?? "");
const localHosts = new Set(["localhost", "127.0.0.1"]);
if (![migratorUrl, appUrl, ledgerEndpoint].every((url) => localHosts.has(url.hostname)) ||
    migratorUrl.port !== "55432" || appUrl.port !== "55432" || ledgerEndpoint.port !== "4566" ||
    ledgerEndpoint.protocol !== "http:" || migratorUrl.pathname !== "/idiomas" || appUrl.pathname !== "/idiomas" ||
    migratorUrl.username !== "idiomas_migrator" || appUrl.username !== "idiomas_app" ||
    process.env.NODE_ENV === "production" ||
    process.env.DELETION_LEDGER_MODE !== "s3" || !process.env.DELETION_LEDGER_HMAC_KEY) {
  throw new Error("Restore drill requires the local development database and ledger");
}

const suffix = randomBytes(5).toString("hex");
const sourceName = `idiomas_restore_source_${suffix}`;
const targetName = `idiomas_restore_target_${suffix}`;
const bucket = `idiomas-restore-drill-${suffix}`;
const dumpPath = `/tmp/idiomas-restore-${suffix}.dump`;
const databaseUrl = (base: URL, name: string) => { const url = new URL(base); url.pathname = `/${name}`; return url.toString(); };
const adminUrl = databaseUrl(migratorUrl, "postgres");
const sourceUrl = databaseUrl(migratorUrl, sourceName);
const targetUrl = databaseUrl(migratorUrl, targetName);
const targetAppUrl = databaseUrl(appUrl, targetName);
const admin = new Client({ connectionString: adminUrl });
const s3 = new S3Client({ region: process.env.DELETION_LEDGER_REGION ?? "us-east-1", endpoint: ledgerEndpoint.toString(), forcePathStyle: true });
let sourceCreated = false, targetCreated = false, bucketCreated = false, dumped = false;
const ident = (name: string) => {
  if (!/^idiomas_restore_(source|target)_[a-f0-9]{10}$/.test(name)) throw new Error("Invalid drill database name");
  return `"${name}"`;
};
function run(file: string, args: string[], env: NodeJS.ProcessEnv = process.env) {
  const result = spawnSync(file, args, { cwd: process.cwd(), env, encoding: "utf8", timeout: 120_000 });
  if (result.error || result.status !== 0) throw new Error(`${file} failed: ${result.error?.message ?? result.stderr?.trim() ?? result.status}`);
  return result.stdout.trim();
}
function docker(...args: string[]) { return run("docker", ["compose", "exec", "-T", "db", ...args]); }
async function connect(url: string) { const client = new Client({ connectionString: url }); await client.connect(); return client; }
const owner = randomUUID(), deletedAccount = randomUUID();
const ids = { session: randomUUID(), material: randomUUID(), item: randomUUID(), writing: randomUUID() };
async function counts(url: string) {
  const client = await connect(url);
  try {
    const rows = await client.query<{ users: number; sessions: number; materials: number; items: number; writings: number }>(
      `SELECT (SELECT count(*)::int FROM auth_user) users,
        (SELECT count(*)::int FROM study_session) sessions,
        (SELECT count(*)::int FROM learner_material) materials,
        (SELECT count(*)::int FROM study_item) items,
        (SELECT count(*)::int FROM writing_document) writings`);
    return rows.rows[0];
  } finally { await client.end(); }
}
try {
  await admin.connect();
  await admin.query(`CREATE DATABASE ${ident(sourceName)}`); sourceCreated = true;
  await admin.query(`CREATE DATABASE ${ident(targetName)}`); targetCreated = true;
  run(process.execPath, ["--import", "tsx", "scripts/migrate.ts"], { ...process.env, DATABASE_MIGRATOR_URL: sourceUrl });
  const source = await connect(sourceUrl);
  try {
    await source.query("INSERT INTO auth_user(id,name,email) VALUES($1,'Restore drill',$2),($3,'Deleted account',$4)",
      [owner, `${owner}@example.test`, deletedAccount, `${deletedAccount}@example.test`]);
    await source.query("INSERT INTO study_session(id,user_id,activity_kind,skill,estimated_minutes) VALUES($1,$2,'reading','reading',5)", [ids.session, owner]);
    await source.query("INSERT INTO learner_material(id,user_id,external_url,external_title) VALUES($1,$2,'https://example.test','Drill')", [ids.material, owner]);
    await source.query("INSERT INTO study_item(id,user_id,kind,expression,normalized_expression,meaning) VALUES($1,$2,'word','drill','drill','drill')", [ids.item, owner]);
    await source.query("INSERT INTO writing_document(id,user_id,create_idempotency_key,create_hash) VALUES($1,$2,'drill','hash')", [ids.writing, owner]);
  } finally { await source.end(); }
  docker("pg_dump", "-Fc", "-U", "idiomas_migrator", "-d", sourceName, "-f", dumpPath); dumped = true;
  await s3.send(new CreateBucketCommand({ Bucket: bucket })); bucketCreated = true;
  process.env.DELETION_LEDGER_BUCKET = bucket;
  const { deletionLedger } = await import("../src/modules/privacy/deletion-ledger");
  const ledger = deletionLedger();
  for (const [scope, resourceId] of Object.entries(ids) as Array<[keyof typeof ids, string]>) {
    const key = await ledger.record(scope, owner, resourceId);
    await ledger.complete(key);
  }
  const accountKey = await ledger.record("account", deletedAccount);
  await ledger.complete(accountKey);
  const sourceAfterBackup = await connect(sourceUrl);
  try {
    await sourceAfterBackup.query("DELETE FROM auth_user WHERE id=$1", [deletedAccount]);
    for (const [table, id] of [["study_session", ids.session], ["learner_material", ids.material], ["study_item", ids.item], ["writing_document", ids.writing]] as const)
      await sourceAfterBackup.query(`DELETE FROM ${table} WHERE id=$1 AND user_id=$2`, [id, owner]);
  } finally { await sourceAfterBackup.end(); }
  docker("pg_restore", "-U", "idiomas_migrator", "-d", targetName, "--no-owner", dumpPath);
  const grants = await connect(targetUrl);
  try {
    await grants.query("GRANT USAGE ON SCHEMA public TO idiomas_app");
    await grants.query("GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO idiomas_app");
  } finally { await grants.end(); }
  const before = await counts(targetUrl);
  if (JSON.stringify(before) !== JSON.stringify({ users: 2, sessions: 1, materials: 1, items: 1, writings: 1 }))
    throw new Error("Backup did not restore the expected synthetic data");
  const restoreEnv = { ...process.env, RESTORE_ISOLATED: "1", RESTORE_SOURCE_BACKUP_ID: `synthetic-${suffix}`, RESTORE_DATABASE_URL: targetAppUrl };
  const mismatch = spawnSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "scripts/restore-verification.ts"], {
    cwd: process.cwd(), env: { ...restoreEnv, RESTORE_EXPECTED_MARKERS: "6" }, encoding: "utf8", timeout: 120_000,
  });
  if (mismatch.status === 0 || JSON.stringify(await counts(targetUrl)) !== JSON.stringify(before))
    throw new Error("Marker count mismatch did not block replay before deletion");
  const replay = JSON.parse(run(process.execPath, ["--conditions=react-server", "--import", "tsx", "scripts/restore-verification.ts"],
    { ...restoreEnv, RESTORE_EXPECTED_MARKERS: "5" })) as { markers: number; accounts: number; resourcesRemoved: number };
  const after = await counts(targetUrl);
  if (replay.markers !== 5 || replay.accounts !== 1 || replay.resourcesRemoved !== 4 ||
      JSON.stringify(after) !== JSON.stringify({ users: 1, sessions: 0, materials: 0, items: 0, writings: 0 }))
    throw new Error("Replay did not remove every restored deletion");
  process.stdout.write(`${JSON.stringify({ backupId: `synthetic-${suffix}`, markerCount: 5, mismatchBlocked: true, before, after, replay: { accounts: replay.accounts, resourcesRemoved: replay.resourcesRemoved }, source: "synthetic-local" })}\n`);
} finally {
  if (bucketCreated) {
    let token: string | undefined;
    do {
      const page = await s3.send(new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token }));
      const objects = (page.Contents ?? []).flatMap((object) => object.Key ? [{ Key: object.Key }] : []);
      if (objects.length) await s3.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: objects } }));
      token = page.NextContinuationToken;
    } while (token);
    await s3.send(new DeleteBucketCommand({ Bucket: bucket }));
  }
  s3.destroy();
  if (dumped) docker("rm", "-f", dumpPath);
  if (targetCreated) await admin.query(`DROP DATABASE ${ident(targetName)} WITH (FORCE)`);
  if (sourceCreated) await admin.query(`DROP DATABASE ${ident(sourceName)} WITH (FORCE)`);
  await admin.end();
}
