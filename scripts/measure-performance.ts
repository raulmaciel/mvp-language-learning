import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { Pool } from "pg";

process.loadEnvFile(".env.local");
const origin = new URL(process.env.BETTER_AUTH_URL ?? "");
const database = new URL(process.env.DATABASE_URL ?? "");
const ledgerEndpoint = new URL(process.env.DELETION_LEDGER_ENDPOINT ?? "");
if (![origin, database, ledgerEndpoint].every((url) => ["localhost", "127.0.0.1"].includes(url.hostname)) || process.env.DELETION_LEDGER_MODE !== "s3") throw new Error("Benchmark is restricted to the local environment");
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });
const users = Array.from({ length: 50 }, () => ({ id: randomUUID(), sessionId: randomUUID(), token: randomBytes(24).toString("base64url") }));
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const results: Record<string, unknown> = { concurrentUsers: users.length, measuredAt: new Date().toISOString(), environment: "local Next.js dev + Docker" };
const p95 = (values: number[]) => values.sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1];
const cookie = (token: string) => {
  const signature = createHmac("sha256", process.env.BETTER_AUTH_SECRET!).update(token).digest("base64");
  return `better-auth.session_token=${encodeURIComponent(`${token}.${signature}`)}`;
};
async function timedRequests(name: string, path: string, init: RequestInit = {}) {
  const durations = await Promise.all(users.map(async ({ token }) => {
    const started = performance.now();
    const response = await fetch(new URL(path, origin), { ...init, headers: { cookie: cookie(token), ...init.headers } });
    if (!response.ok) throw new Error(`${name} returned ${response.status}`);
    await response.arrayBuffer();
    return performance.now() - started;
  }));
  results[name] = { p95Ms: Math.round(p95(durations)), maxMs: Math.round(Math.max(...durations)), requests: durations.length };
}
try {
  for (const [position, entry] of users.entries()) {
    await pool.query("INSERT INTO auth_user(id,name,email,email_verified) VALUES($1,'Benchmark',$2,true)", [entry.id, `benchmark-${position}-${entry.id}@example.test`]);
    await pool.query("INSERT INTO learner_profile(auth_user_id,level,goals,interests,timezone) VALUES($1,'beginner','Study','[\"music\"]','America/Sao_Paulo')", [entry.id]);
    await pool.query("INSERT INTO auth_session(id,expires_at,token,user_id) VALUES($1,now()+interval '1 hour',$2,$3)", [entry.sessionId, entry.token, entry.id]);
  }
  const warm = await fetch(new URL("/api/v1/me/profile", origin), { headers: { cookie: cookie(users[0].token) } });
  if (!warm.ok) throw new Error(`Session warm-up returned ${warm.status}`);
  await timedRequests("profile", "/api/v1/me/profile");
  await timedRequests("progress", `/api/v1/me/progress?from=${today.slice(0, 7)}-01&to=${today}`);
  await timedRequests("suggestions", "/api/v1/me/suggestions", { method: "POST", headers: { origin: origin.origin, "content-type": "application/json" }, body: JSON.stringify({ durationMinutes: 5 }) });
  const { deletionLedger } = await import("../src/modules/privacy/deletion-ledger");
  const ledger = deletionLedger();
  const ledgerDurations = await Promise.all(users.map(async (entry) => {
    const started = performance.now();
    const key = await ledger.record("account", entry.id);
    await ledger.complete(key);
    return performance.now() - started;
  }));
  results.ledger = { p95Ms: Math.round(p95(ledgerDurations)), maxMs: Math.round(Math.max(...ledgerDurations)), markerPairs: ledgerDurations.length };
  const size = await pool.query<{ bytes: string }>("SELECT pg_database_size(current_database())::text AS bytes");
  results.databaseBytes = Number(size.rows[0].bytes);
  process.stdout.write(`${JSON.stringify(results)}\n`);
} finally {
  await pool.query("DELETE FROM auth_user WHERE id = ANY($1)", [users.map((entry) => entry.id)]);
  await pool.end();
}
