import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { access } from "node:fs/promises";

const state = vi.hoisted(() => ({ userId: "" }));
vi.mock("@/modules/auth/authorization", () => ({ requireSession: async () => ({ id: state.userId, role: "learner", emailVerified: true }) }));
vi.mock("@/modules/privacy/deletion-ledger", () => ({ deletionLedger: () => ({ record: async () => "marker", complete: async () => {} }) }));

const userA = randomUUID();
const userB = randomUUID();
let pool: typeof import("@/db/client").pool;

beforeAll(async () => {
  if (await access(".env.local").then(() => true, () => false)) process.loadEnvFile(".env.local");
  ({ pool } = await import("@/db/client"));
  for (const id of [userA, userB]) await pool.query("INSERT INTO auth_user(id,name,email) VALUES($1,'Contrato',$2)", [id, `${id}@example.test`]);
  state.userId = userA;
});

afterAll(async () => {
  if (pool) await pool.query("DELETE FROM auth_user WHERE id = ANY($1)", [[userA, userB]]);
});

const json = (url: string, method: string, body: unknown) => new Request(`http://localhost:3000${url}`, {
  method, headers: { origin: "http://localhost:3000", "content-type": "application/json" }, body: JSON.stringify(body),
});
const plain = (url: string, method = "GET") => new Request(`http://localhost:3000${url}`, { method, headers: { origin: "http://localhost:3000" } });

describe("US1 contracts", () => {
  it("creates profile and windows, suggests a short activity, and resumes the same session", async () => {
    const profileRoute = await import("@/app/api/v1/me/profile/route");
    const windowsRoute = await import("@/app/api/v1/me/windows/route");
    const windowRoute = await import("@/app/api/v1/me/windows/[windowId]/route");
    const suggestionRoute = await import("@/app/api/v1/me/suggestions/route");
    const sessionsRoute = await import("@/app/api/v1/me/sessions/route");
    const sessionRoute = await import("@/app/api/v1/me/sessions/[sessionId]/route");
    const resumeRoute = await import("@/app/api/v1/me/sessions/[sessionId]/resume/route");

    const profile = await profileRoute.PUT(json("/api/v1/me/profile", "PUT", { level: "beginner", goals: "Conversar", interests: ["música"], timezone: "America/Sao_Paulo" }));
    expect(profile.status).toBe(200);
    expect(await profile.json()).toMatchObject({ supportLanguage: "pt", targetLanguage: "en", interests: ["música"] });
    const invalid = await profileRoute.PUT(json("/api/v1/me/profile", "PUT", { level: "beginner", goals: "", interests: ["música"], timezone: "America/Sao_Paulo", extra: true }));
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({ code: "INVALID_INPUT", requestId: expect.any(String) });

    const windowResponse = await windowsRoute.POST(json("/api/v1/me/windows", "POST", { label: "Pausa", durationMinutes: 5, recurrence: "none", capabilities: { canListen: false, canSpeak: false, canRead: false, canWrite: true } }));
    expect(windowResponse.status).toBe(201);
    const window = await windowResponse.json();
    expect(window.durationMinutes).toBe(5);
    expect((await (await windowsRoute.GET(plain("/api/v1/me/windows"))).json())).toHaveLength(1);

    const suggestions = await suggestionRoute.POST(json("/api/v1/me/suggestions", "POST", { windowId: window.id }));
    expect(suggestions.status).toBe(200);
    expect(await suggestions.json()).toContainEqual(expect.objectContaining({ activityKind: "writing", estimatedMinutes: 5, instructions: expect.stringContaining("música") }));

    const created = await sessionsRoute.POST(json("/api/v1/me/sessions", "POST", { activityKind: "writing", skill: "writing", estimatedMinutes: 5, windowId: window.id }));
    expect(created.status).toBe(201);
    const session = await created.json();
    const id = session.id as string;
    const ctx = { params: Promise.resolve({ sessionId: id }) };
    const interrupted = await sessionRoute.PATCH(json(`/api/v1/me/sessions/${id}`, "PATCH", { state: "interrupted", actualSeconds: 63 }), ctx);
    expect((await interrupted.json()).actualSeconds).toBe(63);
    const resumed = await resumeRoute.POST(plain(`/api/v1/me/sessions/${id}/resume`, "POST"), ctx);
    expect(await resumed.json()).toMatchObject({ id, state: "active", actualSeconds: 63 });
    const completed = await sessionRoute.PATCH(json(`/api/v1/me/sessions/${id}`, "PATCH", { state: "completed", actualSeconds: 91, difficulty: 2 }), ctx);
    expect(await completed.json()).toMatchObject({ state: "completed", actualSeconds: 91, difficulty: 2 });
    expect((await resumeRoute.POST(plain(`/api/v1/me/sessions/${id}/resume`, "POST"), ctx)).status).toBe(409);
    expect((await (await sessionsRoute.GET(plain("/api/v1/me/sessions"))).json()).items).toHaveLength(1);

    const corrected = await sessionRoute.PATCH(json(`/api/v1/me/sessions/${id}`, "PATCH", { state: "completed", actualSeconds: 88 }), ctx);
    expect((await corrected.json()).actualSeconds).toBe(88);
    expect((await sessionRoute.DELETE(plain(`/api/v1/me/sessions/${id}`, "DELETE"), ctx)).status).toBe(204);
    expect((await windowRoute.DELETE(plain(`/api/v1/me/windows/${window.id}`, "DELETE"), { params: Promise.resolve({ windowId: window.id }) })).status).toBe(204);
  });

  it("hides another learner's window and session", async () => {
    const windowsRoute = await import("@/app/api/v1/me/windows/route");
    const windowRoute = await import("@/app/api/v1/me/windows/[windowId]/route");
    const sessionsRoute = await import("@/app/api/v1/me/sessions/route");
    const sessionRoute = await import("@/app/api/v1/me/sessions/[sessionId]/route");
    state.userId = userA;
    const window = await (await windowsRoute.POST(json("/api/v1/me/windows", "POST", { label: "Privado", durationMinutes: 10, recurrence: "none", capabilities: { canListen: false, canSpeak: false, canRead: true, canWrite: true } }))).json();
    const session = await (await sessionsRoute.POST(json("/api/v1/me/sessions", "POST", { activityKind: "writing", skill: "writing", estimatedMinutes: 5 }))).json();
    state.userId = userB;
    expect((await windowRoute.PATCH(json(`/api/v1/me/windows/${window.id}`, "PATCH", { label: "Outra", durationMinutes: 10, recurrence: "none", capabilities: { canListen: false, canSpeak: false, canRead: true, canWrite: true } }), { params: Promise.resolve({ windowId: window.id }) })).status).toBe(404);
    expect((await sessionRoute.PATCH(json(`/api/v1/me/sessions/${session.id}`, "PATCH", { state: "completed", actualSeconds: 5 }), { params: Promise.resolve({ sessionId: session.id }) })).status).toBe(404);
  });
});
