import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
const state = vi.hoisted(() => ({ userId: "" }));
vi.mock("@/modules/auth/authorization", () => ({ requireSession: async () => ({ id: state.userId, role: "learner", emailVerified: true }) }));
const first = randomUUID(), second = randomUUID(), itemId = randomUUID(), cardId = randomUUID();
let pool: typeof import("@/db/client").pool;
beforeAll(async () => {
  if (!process.env.DATABASE_URL) process.loadEnvFile(".env.local");
  ({ pool } = await import("@/db/client"));
  await pool.query("INSERT INTO auth_user(id,name,email) VALUES($1,'Progress',$2),($3,'Other',$4)", [first, `${first}@example.test`, second, `${second}@example.test`]);
  await pool.query("INSERT INTO learner_profile(auth_user_id,level,goals,interests,timezone) VALUES($1,'beginner','Study','[\"music\"]','America/Sao_Paulo')", [first]);
  await pool.query("INSERT INTO study_session(id,user_id,activity_kind,skill,estimated_minutes,actual_seconds,state,started_at,ended_at) VALUES($1,$2,'reading','reading',5,120,'completed','2026-11-27T12:00:00Z','2026-11-27T12:02:00Z'),($3,$2,'listening','listening',5,60,'interrupted','2026-11-27T13:00:00Z','2026-11-27T13:01:00Z'),($4,$5,'reading','reading',5,900,'completed','2026-11-27T12:00:00Z','2026-11-27T12:15:00Z')", [randomUUID(), first, randomUUID(), randomUUID(), second]);
  await pool.query("INSERT INTO study_item(id,user_id,kind,expression,normalized_expression,meaning) VALUES($1,$2,'word','progress','progress','progresso')", [itemId, first]);
  await pool.query("INSERT INTO review_card(id,user_id,study_item_id,due_at) VALUES($1,$2,$3,'2026-01-01T00:00:00Z')", [cardId, first, itemId]);
  state.userId = first;
});
afterAll(async () => { if (pool) await pool.query("DELETE FROM auth_user WHERE id = ANY($1)", [[first, second]]); });
const url = (path: string) => `http://localhost:3000/api/v1/me${path}`;
describe("US6 progress contracts", () => {
  it("aggregates actual seconds once per session and isolates goals", async () => {
    const progress = await import("@/app/api/v1/me/progress/route");
    const goals = await import("@/app/api/v1/me/goals/route");
    const data = await progress.GET(new Request(url("/progress?from=2026-11-27&to=2026-11-27")));
    expect(data.status).toBe(200);
    expect(await data.json()).toMatchObject({ totalSeconds: 180, secondsBySkill: { reading: 120, listening: 60, speaking: 0, writing: 0 }, completedActivities: 1, dueReviews: 1, itemsInStudy: 1 });
    expect((await goals.PUT(new Request(url("/goals"), { method: "PUT", headers: { origin: "http://localhost:3000", "content-type": "application/json" }, body: JSON.stringify({ targetMinutesWeek: 90, targetSessionsWeek: 3 }) }))).status).toBe(200);
    expect(await (await goals.GET(new Request(url("/goals")))).json()).toMatchObject({ targetMinutesWeek: 90, targetSessionsWeek: 3 });
    state.userId = second;
    expect(await (await goals.GET(new Request(url("/goals")))).json()).toMatchObject({ targetMinutesWeek: 0, targetSessionsWeek: 0 });
    expect((await (await progress.GET(new Request(url("/progress?from=2026-11-27&to=2026-11-27")))).json()).totalSeconds).toBe(900);
  });
  it("matches corrected and interrupted history across the profile's day boundary", async () => {
    state.userId = first;
    const progress = await import("@/app/api/v1/me/progress/route");
    const sessions = await import("@/app/api/v1/me/sessions/route");
    const single = await import("@/app/api/v1/me/sessions/[sessionId]/route");
    const existing = await pool.query<{ id: string }>(
      "SELECT id FROM study_session WHERE user_id=$1 AND state='completed' ORDER BY started_at LIMIT 1", [first]);
    const id = existing.rows[0].id;
    const corrected = await single.PATCH(new Request(url(`/sessions/${id}`), {
      method: "PATCH", headers: { origin: "http://localhost:3000", "content-type": "application/json" },
      body: JSON.stringify({ state: "completed", actualSeconds: 180 }),
    }), { params: Promise.resolve({ sessionId: id }) });
    expect(corrected.status).toBe(200);
    await pool.query(`INSERT INTO study_session(id,user_id,activity_kind,skill,estimated_minutes,actual_seconds,state,started_at,ended_at)
      VALUES($1,$2,'writing','writing',5,45,'completed','2026-11-28T02:00:00Z','2026-11-28T02:01:00Z')`, [randomUUID(), first]);
    const summary = await progress.GET(new Request(url("/progress?from=2026-11-27&to=2026-11-27")));
    expect(summary.status).toBe(200);
    expect(await summary.json()).toMatchObject({
      totalSeconds: 285, secondsBySkill: { reading: 180, listening: 60, speaking: 0, writing: 45 },
      completedActivities: 2, daily: [{ date: "2026-11-27", seconds: 285 }],
    });
    const history = await sessions.GET(new Request(url("/sessions?limit=20")));
    expect(history.status).toBe(200);
    const rows = (await history.json()).items as Array<{ actualSeconds: number; state: string }>;
    expect(rows.reduce((total, row) => total + row.actualSeconds, 0)).toBe(285);
    expect(rows.filter((row) => row.state === "completed")).toHaveLength(2);
    expect(rows.filter((row) => row.state === "interrupted")).toHaveLength(1);
  });
});
