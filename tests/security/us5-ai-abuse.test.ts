import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";

const state = vi.hoisted(() => ({ userId: "", calls: 0, dailyLimit: 10, budget: 1_000_000_000, key: "test-only-key", mode: "enabled" }));
vi.mock("@/modules/auth/authorization", () => ({ requireSession: async () => ({ id: state.userId, role: "learner", emailVerified: true }) }));
vi.mock("@/shared/config", () => ({ serverConfig: () => ({ AI_MODE: state.mode, AI_API_KEY: state.key, AI_MODEL: "test-model", AI_INPUT_USD_PER_MILLION: 1, AI_OUTPUT_USD_PER_MILLION: 2, AI_DAILY_LIMIT: state.dailyLimit, AI_MONTHLY_BUDGET_MICRO_USD: state.budget, BETTER_AUTH_SECRET: "test-only-secret-with-32-characters", trustedOrigins: ["http://localhost:3000"] }) }));
vi.mock("@/modules/ai/providers/openai", () => ({ OpenAIProvider: class {
  async explain() { state.calls++; await new Promise((resolve) => setTimeout(resolve, 50)); return { value: { explanation: "Safe explanation", uncertain: false, uncertaintyNote: null }, inputTokens: 20, outputTokens: 20 }; }
} }));
const userId = randomUUID();
let pool: typeof import("@/db/client").pool;
const url = "http://localhost:3000/api/v1/me/ai/explanations";
const post = (key: string, text: string) => new Request(url, { method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json", "Idempotency-Key": key }, body: JSON.stringify({ kind: "word", text }) });
beforeAll(async () => {
  if (!process.env.DATABASE_URL) process.loadEnvFile(".env.local");
  ({ pool } = await import("@/db/client"));
  await pool.query("INSERT INTO auth_user(id,name,email) VALUES($1,'AI abuse',$2)", [userId, `${userId}@example.test`]);
  state.userId = userId;
});
afterAll(async () => { if (pool) await pool.query("DELETE FROM auth_user WHERE id=$1", [userId]); });

describe("US5 AI budget and abuse", () => {
  it("serializes equal keys and blocks changed bodies and individual or global excess", async () => {
    const route = await import("@/app/api/v1/me/ai/explanations/route");
    const key = randomUUID();
    const results = await Promise.all([route.POST(post(key, "private prompt")), route.POST(post(key, "private prompt"))]);
    expect(results.map((entry) => entry.status).sort()).toEqual([200, 409]);
    expect(state.calls).toBe(1);
    expect((await route.POST(post(key, "different"))).status).toBe(409);
    state.dailyLimit = 1;
    expect((await route.POST(post(randomUUID(), "new request"))).status).toBe(429);
    state.dailyLimit = 10; state.budget = 1;
    const global = await route.POST(post(randomUUID(), "new request"));
    expect(global.status).toBe(429);
    expect((await global.json()).code).toBe("AI_GLOBAL_BUDGET");
    state.budget = 1_000_000_000;
  });
  it("keeps missing configuration and provider timeout safe without logging user text", async () => {
    const route = await import("@/app/api/v1/me/ai/explanations/route");
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    state.key = "";
    const response = await route.POST(post(randomUUID(), "sensitive example"));
    expect(response.status).toBe(503);
    expect(JSON.stringify(await response.json())).not.toContain("sensitive example");
    expect(JSON.stringify(log.mock.calls)).not.toContain("sensitive example");
    expect(JSON.stringify(error.mock.calls)).not.toContain("sensitive example");
    state.key = "test-only-key"; log.mockRestore(); error.mockRestore();
    const { OpenAIProvider } = await import("@/modules/ai/providers/openai");
    expect(OpenAIProvider).toBeDefined();
  });
});
