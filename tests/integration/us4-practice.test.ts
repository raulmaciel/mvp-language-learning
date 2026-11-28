import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
const state = vi.hoisted(() => ({ userId: "" }));
vi.mock("@/modules/auth/authorization", () => ({ requireSession: async () => ({ id: state.userId, role: "learner", emailVerified: true }) }));
vi.mock("@/modules/privacy/deletion-ledger", () => ({ deletionLedger: () => ({ record: async () => "marker", complete: async () => {} }) }));
const userId = randomUUID(), otherId = randomUUID();
let pool: typeof import("@/db/client").pool;
const base = "http://localhost:3000/api/v1/me/writings";
const post = (path: string, body: unknown, key: string) => new Request(`${base}${path}`, { method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json", "Idempotency-Key": key }, body: JSON.stringify(body) });
const get = (path: string) => new Request(`${base}${path}`);
const del = (path: string) => new Request(`${base}${path}`, { method: "DELETE", headers: { origin: "http://localhost:3000" } });
beforeAll(async () => {
  if (!process.env.DATABASE_URL) process.loadEnvFile(".env.local");
  ({ pool } = await import("@/db/client"));
  await pool.query("INSERT INTO auth_user(id,name,email) VALUES($1,'Writer',$2),($3,'Other',$4)", [userId, `${userId}@example.test`, otherId, `${otherId}@example.test`]);
  state.userId = userId;
});
afterAll(async () => { if (pool) await pool.query("DELETE FROM auth_user WHERE id = ANY($1)", [[userId, otherId]]); });

describe("US4 writing contracts", () => {
  it("creates and versions immutably, replays equal requests, rejects key conflicts and isolates deletion", async () => {
    const writings = await import("@/app/api/v1/me/writings/route");
    const versions = await import("@/app/api/v1/me/writings/[writingId]/versions/route");
    const single = await import("@/app/api/v1/me/writings/[writingId]/route");
    const key = randomUUID(), body = { body: "First draft", prompt: "Write about a trip", topic: "travel" };
    const created = await writings.POST(post("", body, key));
    expect(created.status).toBe(201);
    const writing = await created.json();
    expect(writing.versions).toMatchObject([{ versionNumber: 1, body: "First draft" }]);
    expect((await writings.POST(post("", { topic: "travel", body: "First draft", prompt: "Write about a trip" }, key))).status).toBe(200);
    expect((await writings.POST(post("", { ...body, body: "Changed" }, key))).status).toBe(409);
    const ctx = { params: Promise.resolve({ writingId: writing.id }) };
    const versionKey = randomUUID();
    expect((await versions.POST(post(`/${writing.id}/versions`, { body: "Second draft" }, versionKey), ctx)).status).toBe(201);
    expect((await versions.POST(post(`/${writing.id}/versions`, { body: "Second draft" }, versionKey), ctx)).status).toBe(200);
    expect((await versions.POST(post(`/${writing.id}/versions`, { body: "Different" }, versionKey), ctx)).status).toBe(409);
    const page = await (await writings.GET(get("?limit=1"))).json();
    expect(page.items[0].versions).toMatchObject([{ body: "First draft" }, { body: "Second draft" }]);
    state.userId = otherId;
    expect((await versions.POST(post(`/${writing.id}/versions`, { body: "Intrusion" }, randomUUID()), ctx)).status).toBe(404);
    expect((await single.DELETE(del(`/${writing.id}`), ctx)).status).toBe(404);
    state.userId = userId;
    expect((await single.DELETE(del(`/${writing.id}`), ctx)).status).toBe(204);
    expect((await writings.GET(get(""))).status).toBe(200);
    expect((await (await writings.GET(get(""))).json()).items).toHaveLength(0);
  });
});
