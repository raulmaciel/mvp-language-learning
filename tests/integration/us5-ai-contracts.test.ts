import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

const state = vi.hoisted(() => ({ userId: "", calls: 0, mode: "enabled", dailyLimit: 10, budget: 1_000_000_000 }));
vi.mock("@/modules/auth/authorization", () => ({ requireSession: async () => ({ id: state.userId, role: "learner", emailVerified: true }) }));
vi.mock("@/shared/config", () => ({ serverConfig: () => ({ AI_MODE: state.mode, AI_API_KEY: "test-only-key", AI_MODEL: "test-model", AI_INPUT_USD_PER_MILLION: 1, AI_OUTPUT_USD_PER_MILLION: 2, AI_DAILY_LIMIT: state.dailyLimit, AI_MONTHLY_BUDGET_MICRO_USD: state.budget, BETTER_AUTH_SECRET: "test-only-secret-with-32-characters", trustedOrigins: ["http://localhost:3000"] }) }));
vi.mock("@/modules/ai/providers/openai", () => ({ OpenAIProvider: class {
  async explain() { state.calls++; return { value: { explanation: "Use a short sentence.", uncertain: false, uncertaintyNote: null }, inputTokens: 20, outputTokens: 30 }; }
  async feedback() { state.calls++; return { value: { suggestions: [{ excerpt: "I goes", suggestion: "I go", reason: "Present tense agreement" }], uncertain: false }, inputTokens: 25, outputTokens: 35 }; }
} }));
const userId = randomUUID(), otherId = randomUUID(), writingId = randomUUID(), versionId = randomUUID();
let pool: typeof import("@/db/client").pool;
const base = "http://localhost:3000/api/v1/me/ai";
const post = (path: string, body: unknown, key = randomUUID()) => new Request(`${base}${path}`, { method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json", "Idempotency-Key": key }, body: JSON.stringify(body) });
beforeAll(async () => {
  if (!process.env.DATABASE_URL) process.loadEnvFile(".env.local");
  ({ pool } = await import("@/db/client"));
  await pool.query("INSERT INTO auth_user(id,name,email) VALUES($1,'AI student',$2),($3,'Other',$4)", [userId, `${userId}@example.test`, otherId, `${otherId}@example.test`]);
  await pool.query("INSERT INTO writing_document(id,user_id,create_idempotency_key,create_hash) VALUES($1,$2,$3,'test')", [writingId, userId, randomUUID()]);
  await pool.query("INSERT INTO writing_version(id,document_id,user_id,body,version_number,idempotency_key) VALUES($1,$2,$3,'I goes',1,$4)", [versionId, writingId, userId, randomUUID()]);
  state.userId = userId;
});
afterAll(async () => { if (pool) await pool.query("DELETE FROM auth_user WHERE id = ANY($1)", [[userId, otherId]]); });

describe("US5 AI contracts", () => {
  it("reports quota and returns validated explanation and feedback without changing the original", async () => {
    const quota = await import("@/app/api/v1/me/ai/quota/route");
    const explanations = await import("@/app/api/v1/me/ai/explanations/route");
    const feedback = await import("@/app/api/v1/me/ai/writing-feedback/route");
    expect((await (await quota.GET(new Request(`${base}/quota`))).json()).availability).toBe("available");
    const key = randomUUID(), body = { kind: "word", text: "hello" };
    const first = await explanations.POST(post("/explanations", body, key));
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ explanation: "Use a short sentence.", uncertain: false });
    expect((await explanations.POST(post("/explanations", body, key))).status).toBe(200);
    expect(state.calls).toBe(1);
    expect((await explanations.POST(post("/explanations", { kind: "word", text: "changed" }, key))).status).toBe(409);
    expect((await explanations.POST(post("/explanations", { kind: "word", text: "" }))).status).toBe(400);
    const suggestion = await feedback.POST(post("/writing-feedback", { writingVersionId: versionId }));
    expect(suggestion.status).toBe(200);
    expect(await suggestion.json()).toMatchObject({ suggestions: [{ suggestion: "I go" }] });
    expect((await pool.query("SELECT body FROM writing_version WHERE id=$1", [versionId])).rows[0].body).toBe("I goes");
    expect((await (await quota.GET(new Request(`${base}/quota`))).json()).usedToday).toBe(2);
    state.userId = otherId;
    expect((await feedback.POST(post("/writing-feedback", { writingVersionId: versionId }))).status).toBe(404);
    state.userId = userId;
  });
});
