import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

const state = vi.hoisted(() => ({ userId: "" }));
vi.mock("@/modules/auth/authorization", () => ({ requireSession: async () => ({ id: state.userId, role: "learner", emailVerified: true }) }));
const first = randomUUID(), second = randomUUID(), itemId = randomUUID();
let pool: typeof import("@/db/client").pool;
const base = "http://localhost:3000/api/v1/me/reviews";
const post = (path: string, body: unknown, key?: string) => new Request(`${base}${path}`, { method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json", ...(key ? { "Idempotency-Key": key } : {}) }, body: JSON.stringify(body) });
const get = (path: string) => new Request(`${base}${path}`);

beforeAll(async () => {
  if (!process.env.DATABASE_URL) process.loadEnvFile(".env.local");
  ({ pool } = await import("@/db/client"));
  await pool.query("INSERT INTO auth_user(id,name,email) VALUES($1,'Reviewer',$2),($3,'Other',$4)", [first, `${first}@example.test`, second, `${second}@example.test`]);
  await pool.query("INSERT INTO study_item(id,user_id,kind,expression,normalized_expression,meaning) VALUES($1,$2,'word','hello','hello','olá')", [itemId, first]);
  state.userId = first;
});
afterAll(async () => { if (pool) await pool.query("DELETE FROM auth_user WHERE id = ANY($1)", [[first, second]]); });

describe("US3 review contracts", () => {
  it("creates a card, answers idempotently, preserves manual due date and pages owned history", async () => {
    const cards = await import("@/app/api/v1/me/reviews/cards/route");
    const due = await import("@/app/api/v1/me/reviews/due/route");
    const answers = await import("@/app/api/v1/me/reviews/[cardId]/answers/route");
    const history = await import("@/app/api/v1/me/reviews/history/route");
    const created = await cards.POST(post("/cards", { itemId }));
    expect(created.status).toBe(201);
    const card = await created.json();
    expect(card.item).toMatchObject({ id: itemId, expression: "hello" });
    expect((await cards.POST(post("/cards", { itemId }))).status).toBe(409);
    const queue = await (await due.GET(get("/due"))).json();
    expect(queue.map((entry: { id: string }) => entry.id)).toContain(card.id);
    const key = randomUUID();
    const ctx = { params: Promise.resolve({ cardId: card.id }) };
    const body = { rating: "good", manual: false };
    const result = await answers.POST(post(`/${card.id}/answers`, body, key), ctx);
    expect(result.status).toBe(200);
    const scheduled = await result.json();
    expect(new Date(scheduled.nextDueAt).getTime()).toBeGreaterThan(Date.now());
    await pool.query("UPDATE study_item SET known_state='known' WHERE id=$1", [itemId]);
    const knownQueue = await (await due.GET(get("/due?manual=true"))).json();
    expect(knownQueue.find((entry: { id: string }) => entry.id === card.id).dueAt).toBe(scheduled.nextDueAt);
    expect((await answers.POST(post(`/${card.id}/answers`, body, key), ctx)).status).toBe(200);
    expect((await answers.POST(post(`/${card.id}/answers`, { rating: "easy", manual: false }, key), ctx)).status).toBe(409);
    const manual = await answers.POST(post(`/${card.id}/answers`, { rating: "again", manual: true }, randomUUID()), ctx);
    expect((await manual.json()).nextDueAt).toBe(scheduled.nextDueAt);
    const page = await (await history.GET(get("/history?limit=1"))).json();
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({ manual: true, previousDueAt: scheduled.nextDueAt, nextDueAt: scheduled.nextDueAt });
    const next = await (await history.GET(get(`/history?limit=1&cursor=${encodeURIComponent(page.nextCursor)}`))).json();
    expect(next.items).toHaveLength(1);
    state.userId = second;
    expect((await history.GET(get(`/history?cardId=${card.id}`))).status).toBe(404);
    expect((await answers.POST(post(`/${card.id}/answers`, body, randomUUID()), ctx)).status).toBe(404);
  });
});
