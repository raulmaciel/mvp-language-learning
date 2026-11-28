import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

const state = vi.hoisted(() => ({ userId: "", writes: [] as string[], completions: [] as string[], failLedger: false }));
vi.mock("@/modules/auth/authorization", () => ({
  requireSession: async () => ({ id: state.userId, role: "learner", emailVerified: true }),
  requireRecentPassword: async (_headers: Headers, password: string) => { if (password !== "correct") throw new (await import("@/shared/http")).PublicError("REAUTH_REQUIRED", 403); },
}));
vi.mock("@/modules/privacy/deletion-ledger", () => ({ deletionLedger: () => ({
  record: async (_scope: string, id: string) => { if (state.failLedger) throw new Error("ledger unavailable"); const { pool } = await import("@/db/client"); const row = await pool.query("SELECT id FROM auth_user WHERE id=$1", [id]); expect(row.rowCount).toBe(1); state.writes.push(id); return `marker/${id}`; },
  complete: async (key: string) => { state.completions.push(key); },
}) }));

const first = randomUUID(), second = randomUUID();
let pool: typeof import("@/db/client").pool;
const url = (path: string) => `http://localhost:3000/api/v1/me${path}`;
const headers = { origin: "http://localhost:3000", "content-type": "application/json" };

beforeAll(async () => {
  if (!process.env.DATABASE_URL) process.loadEnvFile(".env.local");
  ({ pool } = await import("@/db/client"));
  await pool.query("INSERT INTO auth_user(id,name,email,email_verified) VALUES($1,'Primeiro',$2,true),($3,'Segundo',$4,true)", [first, `${first}@example.test`, second, `${second}@example.test`]);
  await pool.query("INSERT INTO auth_account(id,account_id,provider_id,user_id,password) VALUES($1,$2,'credential',$2,'HASH-NEVER-EXPORT')", [randomUUID(), first]);
  await pool.query("INSERT INTO auth_verification(id,identifier,value,expires_at) VALUES($1,$2,'RESET-TOKEN-NEVER-EXPORT',now()+interval '1 hour')", [randomUUID(), `${first}@example.test`]);
  await pool.query("INSERT INTO learner_profile(auth_user_id,level,goals,interests,timezone) VALUES($1,'beginner','Estudar','[\"music\"]','America/Sao_Paulo')", [first]);
  await pool.query("INSERT INTO study_item(id,user_id,kind,expression,normalized_expression,meaning) VALUES($1,$2,'word','private-first','private-first','segredo'),($3,$4,'word','private-second','private-second','segredo')", [randomUUID(), first, randomUUID(), second]);
  state.userId = first;
});
afterAll(async () => { if (pool) await pool.query("DELETE FROM auth_user WHERE id = ANY($1)", [[first, second]]); });

describe("privacy lifecycle", () => {
  it("requires a short single-use scoped grant and exports only the account's data without credentials", async () => {
    const reauth = await import("@/app/api/v1/me/privacy/reauth/route");
    const exported = await import("@/app/api/v1/me/privacy/export/route");
    expect((await exported.GET(new Request(url("/privacy/export")))).status).toBe(403);
    const wrong = await reauth.POST(new Request(url("/privacy/reauth"), { method: "POST", headers, body: JSON.stringify({ password: "wrong", scope: "export" }) }));
    expect(wrong.status).toBe(403);
    const issued = await reauth.POST(new Request(url("/privacy/reauth"), { method: "POST", headers, body: JSON.stringify({ password: "correct", scope: "export" }) }));
    expect(issued.status).toBe(200);
    const token = (await issued.json()).grant as string;
    state.userId = second;
    expect((await exported.GET(new Request(url("/privacy/export"), { headers: { "x-privacy-grant": token } }))).status).toBe(403);
    state.userId = first;
    const cross = await exported.GET(new Request(url("/privacy/export"), { headers: { "x-privacy-grant": token } }));
    expect(cross.status).toBe(200);
    expect(cross.headers.get("cache-control")).toBe("no-store");
    const body = await cross.text();
    expect(body).toContain("private-first");
    expect(body).not.toContain("private-second");
    expect(body).not.toContain("HASH-NEVER-EXPORT");
    expect(body).not.toContain("RESET-TOKEN-NEVER-EXPORT");
    expect(body).not.toContain("password");
    expect((await exported.GET(new Request(url("/privacy/export"), { headers: { "x-privacy-grant": token } }))).status).toBe(403);
  });

  it("writes a marker before cascading account deletion and revokes all sessions", async () => {
    const reauth = await import("@/app/api/v1/me/privacy/reauth/route");
    const account = await import("@/app/api/v1/me/account/route");
    const issued = await reauth.POST(new Request(url("/privacy/reauth"), { method: "POST", headers, body: JSON.stringify({ password: "correct", scope: "delete" }) }));
    const token = (await issued.json()).grant as string;
    state.failLedger = true;
    expect((await account.DELETE(new Request(url("/account"), { method: "DELETE", headers: { origin: "http://localhost:3000", "x-privacy-grant": token } }))).status).toBe(503);
    expect((await pool.query("SELECT id FROM auth_user WHERE id=$1", [first])).rowCount).toBe(1);
    state.failLedger = false;
    const retry = await reauth.POST(new Request(url("/privacy/reauth"), { method: "POST", headers, body: JSON.stringify({ password: "correct", scope: "delete" }) }));
    const retryToken = (await retry.json()).grant as string;
    expect((await account.DELETE(new Request(url("/account"), { method: "DELETE", headers: { origin: "http://localhost:3000", "x-privacy-grant": retryToken } }))).status).toBe(204);
    expect(state.writes).toEqual([first]);
    expect(state.completions).toEqual([`marker/${first}`]);
    for (const table of ["auth_user", "auth_account", "learner_profile", "study_item", "privacy_grant"]) {
      const result = await pool.query(`SELECT COUNT(*)::int AS n FROM ${table} WHERE ${table === "learner_profile" ? "auth_user_id" : table === "auth_user" ? "id" : "user_id"}=$1`, [first]);
      expect(result.rows[0].n).toBe(0);
    }
    expect((await pool.query("SELECT COUNT(*)::int AS n FROM auth_verification WHERE identifier=$1", [`${first}@example.test`])).rows[0].n).toBe(0);
    expect((await pool.query("SELECT COUNT(*)::int AS n FROM study_item WHERE user_id=$1", [second])).rows[0].n).toBe(1);
  });
});
