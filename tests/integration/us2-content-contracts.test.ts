import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { access } from "node:fs/promises";

const state = vi.hoisted(() => ({ userId: "" }));
vi.mock("@/modules/auth/authorization", () => ({ requireSession: async () => ({ id: state.userId, role: "learner", emailVerified: true }) }));
vi.mock("@/modules/privacy/deletion-ledger", () => ({ deletionLedger: () => ({ record: async () => "marker", complete: async () => {} }) }));
const userId = randomUUID();
const catalogIds: string[] = [];
let pool: typeof import("@/db/client").pool;
beforeAll(async () => {
  if (await access(".env.local").then(() => true, () => false)) process.loadEnvFile(".env.local");
  ({ pool } = await import("@/db/client"));
  await pool.query("INSERT INTO auth_user(id,name,email) VALUES($1,'Conteúdo',$2)", [userId, `${userId}@example.test`]);
  state.userId = userId;
});
afterAll(async () => { if (pool) { await pool.query("DELETE FROM auth_user WHERE id=$1", [userId]); if (catalogIds.length) await pool.query("DELETE FROM material WHERE id = ANY($1)", [catalogIds]); } });

const url = (path: string) => `http://localhost:3000/api/v1${path}`;
const post = (path: string, body: unknown, key?: string) => new Request(url(path), { method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json", ...(key ? { "Idempotency-Key": key } : {}) }, body: JSON.stringify(body) });
const patch = (path: string, body: unknown) => new Request(url(path), { method: "PATCH", headers: { origin: "http://localhost:3000", "content-type": "application/json" }, body: JSON.stringify(body) });
const get = (path: string) => new Request(url(path));
const del = (path: string) => new Request(url(path), { method: "DELETE", headers: { origin: "http://localhost:3000" } });

describe("US2 content contracts", () => {
  it("starts a reading session with an available curated material", async () => {
    const id = randomUUID(); catalogIds.push(id);
    await pool.query("INSERT INTO material(id,kind,title,description,url,estimated_minutes,level,topics,source_name,access_conditions,license,available,published_at) VALUES($1,'external','Test link','Fictitious','https://example.com/read',5,'beginner','[]','Test','At origin','Link only',true,now())", [id]);
    const sessions = await import("@/app/api/v1/me/sessions/route");
    const response = await sessions.POST(post("/me/sessions", { activityKind: "reading", skill: "reading", estimatedMinutes: 5, materialId: id }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ materialId: id, state: "active" });
  });
  it("paginates personal materials and replays an idempotent registration", async () => {
    const route = await import("@/app/api/v1/me/materials/route");
    const body = { externalUrl: "https://example.com/lesson-a", externalTitle: "Lesson A", status: "planned" };
    const key = randomUUID();
    const created = await route.POST(post("/me/materials", body, key));
    expect(created.status).toBe(201);
    const first = await created.json();
    expect(first).toMatchObject({ externalUrl: body.externalUrl, status: "planned" });
    const replay = await route.POST(post("/me/materials", { status: "planned", externalTitle: "Lesson A", externalUrl: body.externalUrl }, key));
    expect(replay.status).toBe(200);
    expect((await replay.json()).id).toBe(first.id);
    expect((await route.POST(post("/me/materials", { ...body, externalTitle: "Changed" }, key))).status).toBe(409);
    for (const suffix of ["b", "c"]) expect((await route.POST(post("/me/materials", { externalUrl: `https://example.com/lesson-${suffix}`, externalTitle: `Lesson ${suffix}`, status: "planned" }, randomUUID()))).status).toBe(201);
    const firstPage = await (await route.GET(get("/me/materials?limit=2"))).json();
    expect(firstPage.items).toHaveLength(2);
    const secondPage = await (await route.GET(get(`/me/materials?limit=2&cursor=${encodeURIComponent(firstPage.nextCursor)}`))).json();
    expect(secondPage.items).toHaveLength(1);
    expect(new Set([...firstPage.items, ...secondPage.items].map((item: { id: string }) => item.id)).size).toBe(3);
    const entryRoute = await import("@/app/api/v1/me/materials/[entryId]/route");
    const ctx = { params: Promise.resolve({ entryId: first.id }) };
    expect((await entryRoute.PATCH(patch(`/me/materials/${first.id}`, { status: "completed", interest: "interesting", comprehension: 4, difficulty: 2 }), ctx)).status).toBe(200);
    expect((await entryRoute.DELETE(del(`/me/materials/${first.id}`), ctx)).status).toBe(204);
  });

  it("reuses a normalized item, preserves its meaning and paginates two contexts", async () => {
    const materials = await import("@/app/api/v1/me/materials/route");
    const items = await import("@/app/api/v1/me/items/route");
    const contexts = await import("@/app/api/v1/me/items/[itemId]/contexts/route");
    const itemRoute = await import("@/app/api/v1/me/items/[itemId]/route");
    const lists = await import("@/app/api/v1/me/item-lists/route");
    const listEntries = await import("@/app/api/v1/me/item-lists/[listId]/items/route");
    const materialA = await (await materials.POST(post("/me/materials", { externalUrl: "https://example.com/source-a", externalTitle: "Source A", status: "completed" }, randomUUID()))).json();
    const materialB = await (await materials.POST(post("/me/materials", { externalUrl: "https://example.com/source-b", externalTitle: "Source B", status: "completed" }, randomUUID()))).json();
    const key = randomUUID();
    const body = { kind: "word", expression: "  Ｈｅｌｌｏ  world  ", meaning: "olá", learnerMaterialId: materialA.id, contextExcerpt: "Hello world", contextLocation: "Intro" };
    const created = await items.POST(post("/me/items", body, key));
    expect(created.status).toBe(201);
    const item = await created.json();
    expect(item.contextCount).toBe(1);
    expect((await items.POST(post("/me/items", { ...body }, key))).status).toBe(200);
    const reused = await items.POST(post("/me/items", { kind: "word", expression: "hello world", meaning: "different", learnerMaterialId: materialB.id, contextExcerpt: "Second source" }, randomUUID()));
    expect(reused.status).toBe(200);
    expect(await reused.json()).toMatchObject({ id: item.id, meaning: "olá", contextCount: 2 });
    const found = await (await items.GET(get("/me/items?expression=HELLO%20WORLD"))).json();
    expect(found.items).toHaveLength(1);
    const ctx = { params: Promise.resolve({ itemId: item.id }) };
    const firstPage = await (await contexts.GET(get(`/me/items/${item.id}/contexts?limit=1`), ctx)).json();
    const secondPage = await (await contexts.GET(get(`/me/items/${item.id}/contexts?limit=1&cursor=${encodeURIComponent(firstPage.nextCursor)}`), ctx)).json();
    expect(new Set([...firstPage.items, ...secondPage.items].map((entry: { id: string }) => entry.id)).size).toBe(2);
    const contextKey = randomUUID();
    const extra = { excerpt: "Third context", location: "note" };
    expect((await contexts.POST(post(`/me/items/${item.id}/contexts`, extra, contextKey), ctx)).status).toBe(201);
    expect((await contexts.POST(post(`/me/items/${item.id}/contexts`, { location: "note", excerpt: "Third context" }, contextKey), ctx)).status).toBe(200);
    expect((await contexts.POST(post(`/me/items/${item.id}/contexts`, { excerpt: "Changed" }, contextKey), ctx)).status).toBe(409);
    const other = await (await items.POST(post("/me/items", { kind: "word", expression: "separate", meaning: "separado" }, randomUUID()))).json();
    expect(other.contextCount).toBe(0);
    expect((await (await contexts.GET(get(`/me/items/${other.id}/contexts`), { params: Promise.resolve({ itemId: other.id }) })).json()).items).toHaveLength(0);
    expect((await contexts.POST(post(`/me/items/${other.id}/contexts`, extra, contextKey), { params: Promise.resolve({ itemId: other.id }) })).status).toBe(409);
    const list = await (await lists.POST(post("/me/item-lists", { name: "Úteis" }))).json();
    expect((await listEntries.POST(post(`/me/item-lists/${list.id}/items`, { itemId: item.id }), { params: Promise.resolve({ listId: list.id }) })).status).toBe(204);
    expect((await itemRoute.PATCH(patch(`/me/items/${item.id}`, { knownState: "known", meaning: "oi" }), ctx)).status).toBe(200);
    expect((await itemRoute.DELETE(del(`/me/items/${item.id}`), ctx)).status).toBe(204);
    expect((await contexts.GET(get(`/me/items/${item.id}/contexts`), ctx)).status).toBe(404);
  });
});
