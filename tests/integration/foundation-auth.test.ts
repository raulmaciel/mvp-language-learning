import { beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { access } from "node:fs/promises";

const sent = vi.hoisted(() => ({ urls: [] as string[] }));
vi.mock("@/modules/auth/email", () => ({ sendAccountEmail: async (_to: string, _subject: string, url: string) => { sent.urls.push(url); } }));

beforeAll(async () => {
  if (await access(".env.local").then(() => true, () => false)) process.loadEnvFile(".env.local");
});

describe("Better Auth with PostgreSQL", () => {
  it("requires verification before sign-in and persists a valid session", async () => {
    const { auth } = await import("@/modules/auth/auth");
    const { pool } = await import("@/db/client");
    const email = `foundation-${randomUUID()}@example.test`;
    const password = "Foundation!Password123";
    const signed = await auth.api.signUpEmail({ body: { name: "Teste", email, password } });
    expect(signed.user.email).toBe(email);
    const before = await pool.query<{ email_verified: boolean }>("SELECT email_verified FROM auth_user WHERE email=$1", [email]);
    expect(before.rows[0].email_verified).toBe(false);
    await expect(auth.api.signInEmail({ body: { email, password } })).rejects.toBeDefined();
    const token = new URL(sent.urls.at(-1)!).searchParams.get("token");
    expect(token).toBeTruthy();
    await auth.api.verifyEmail({ query: { token: token! } });
    const after = await pool.query<{ email_verified: boolean }>("SELECT email_verified FROM auth_user WHERE email=$1", [email]);
    expect(after.rows[0].email_verified).toBe(true);
    const login = await auth.api.signInEmail({ body: { email, password } });
    expect(login.token).toBeTruthy();
    const sessions = await pool.query<{ user_id: string }>("SELECT user_id FROM auth_session WHERE token=$1", [login.token]);
    expect(sessions.rows).toHaveLength(1);
    await auth.api.requestPasswordReset({ body: { email } });
    const resetUrl = new URL(sent.urls.at(-1)!);
    const resetToken = resetUrl.searchParams.get("token") ?? resetUrl.pathname.split("/").at(-1)!;
    expect(resetToken.length).toBeGreaterThan(10);
    await auth.api.resetPassword({ body: { token: resetToken, newPassword: "NewFoundation!Password123" } });
    const revoked = await pool.query("SELECT id FROM auth_session WHERE token=$1", [login.token]);
    expect(revoked.rows).toHaveLength(0);
    await expect(auth.api.signInEmail({ body: { email, password } })).rejects.toBeDefined();
    expect((await auth.api.signInEmail({ body: { email, password: "NewFoundation!Password123" } })).token).toBeTruthy();
  });
});
