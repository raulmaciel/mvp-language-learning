import { describe, expect, it, vi } from "vitest";

vi.mock("@/modules/auth/auth", () => ({ auth: { api: { getSession: vi.fn(), verifyPassword: vi.fn() } } }));
vi.mock("@/db/client", () => ({ pool: { query: vi.fn() } }));

import { PublicError, readJson } from "@/shared/http";
import { assertTrustedOrigin, consumeLimit } from "@/shared/abuse-protection";
import { ownedWhere, requireCatalogAdmin, requireRecentPassword, requireSession, requireVerifiedActor } from "@/modules/auth/authorization";
import { auth } from "@/modules/auth/auth";
import { user } from "@/db/schema/auth";
import { PgDialect } from "drizzle-orm/pg-core";
import { DeletionLedger, type LedgerStore } from "@/modules/privacy/deletion-ledger";
import { parseServerConfig } from "@/shared/config";
import { pool } from "@/db/client";
import { z } from "zod";

const config = {
  NODE_ENV: "test" as const, DATABASE_URL: "postgresql://a:b@localhost/test", BETTER_AUTH_URL: "http://localhost:3000",
  BETTER_AUTH_SECRET: "a".repeat(32), TRUSTED_ORIGINS: "http://localhost:3000", SMTP_HOST: "localhost",
  SMTP_PORT: "1025", EMAIL_FROM: "test@example.com", DELETION_LEDGER_HMAC_KEY: "b".repeat(32),
};

describe("foundation security", () => {
  it("rejects absent, expired, and unverified sessions", () => {
    expect(() => requireVerifiedActor(null)).toThrow(PublicError);
    const user = { id: "u1", emailVerified: true, role: "learner" };
    expect(() => requireVerifiedActor({ user, session: { expiresAt: new Date(0) } })).toThrow(PublicError);
    expect(() => requireVerifiedActor({ user: { ...user, emailVerified: false }, session: { expiresAt: new Date(Date.now() + 60_000) } })).toThrow(PublicError);
    expect(requireVerifiedActor({ user, session: { expiresAt: new Date(Date.now() + 60_000) } }).id).toBe("u1");
  });

  it("keeps catalog role server controlled", () => {
    expect(() => requireCatalogAdmin({ id: "u1", role: "learner", emailVerified: true })).toThrow(PublicError);
    expect(() => requireCatalogAdmin({ id: "u2", role: "catalog_admin", emailVerified: true })).not.toThrow();
  });

  it("checks the owner and resource in the same database predicate", () => {
    const dialect = new PgDialect();
    const query = dialect.sqlToQuery(ownedWhere(user.id, user.email, { id: "owner-A", role: "learner", emailVerified: true }, "resource-B"));
    expect(query.sql).toContain("and");
    expect(query.params).toEqual(["owner-A", "resource-B"]);
  });

  it("rejects a session after reset revokes it", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null);
    await expect(requireSession(new Headers())).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("requires the current password before account deletion", async () => {
    vi.mocked(auth.api.verifyPassword).mockRejectedValueOnce(new Error("wrong password"));
    await expect(requireRecentPassword(new Headers(), "wrong")).rejects.toMatchObject({ code: "REAUTH_REQUIRED" });
    vi.mocked(auth.api.verifyPassword).mockResolvedValueOnce({ status: true } as never);
    await expect(requireRecentPassword(new Headers(), "correct")).resolves.toBeUndefined();
  });

  it("rejects cross-origin mutations", () => {
    expect(() => assertTrustedOrigin(new Request("http://localhost:3000/api", { method: "POST", headers: { origin: "https://evil.example" } }), ["http://localhost:3000"])).toThrow("UNTRUSTED_ORIGIN");
    expect(() => assertTrustedOrigin(new Request("http://localhost:3000/api", { method: "POST" }), ["http://localhost:3000"])).toThrow("UNTRUSTED_ORIGIN");
  });

  it("limits body size and rejects unknown fields", async () => {
    const schema = z.strictObject({ text: z.string().max(3) });
    await expect(readJson(new Request("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "ok", extra: 1 }) }), schema)).rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(readJson(new Request("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "long" }) }), schema)).rejects.toMatchObject({ code: "INVALID_INPUT" });
    await expect(readJson(new Request("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: "123456" }), schema, 4)).rejects.toMatchObject({ code: "BODY_TOO_LARGE" });
  });

  it("rejects unsafe production configuration", () => {
    expect(() => parseServerConfig({ ...config, NODE_ENV: "production" })).toThrow("Invalid server configuration");
    expect(parseServerConfig(config).trustedOrigins).toEqual(["http://localhost:3000"]);
  });

  it("denies when persistent limit exceeds threshold", async () => {
    vi.stubEnv("DATABASE_URL", config.DATABASE_URL);
    vi.stubEnv("BETTER_AUTH_URL", config.BETTER_AUTH_URL);
    vi.stubEnv("BETTER_AUTH_SECRET", config.BETTER_AUTH_SECRET);
    vi.stubEnv("TRUSTED_ORIGINS", config.TRUSTED_ORIGINS);
    vi.stubEnv("SMTP_HOST", config.SMTP_HOST);
    vi.stubEnv("EMAIL_FROM", config.EMAIL_FROM);
    vi.stubEnv("DELETION_LEDGER_HMAC_KEY", config.DELETION_LEDGER_HMAC_KEY);
    vi.mocked(pool.query).mockResolvedValueOnce({ rows: [{ attempts: 2 }] } as never);
    expect((await consumeLimit("u1", { bucket: "test", max: 1, windowSeconds: 60 })).allowed).toBe(false);
    vi.unstubAllEnvs();
  });

  it("fails closed if the external ledger cannot confirm a marker", async () => {
    const store: LedgerStore = { put: vi.fn().mockRejectedValue(new Error("unavailable")), list: vi.fn(), get: vi.fn() };
    const ledger = new DeletionLedger(store, "k".repeat(32));
    await expect(ledger.record("session", "u1", "s1")).rejects.toThrow("unavailable");
  });

  it("records hashed identifiers and exposes pending replay", async () => {
    const objects = new Map<string, string>();
    const store: LedgerStore = {
      put: async (key, body) => { if (!objects.has(key)) objects.set(key, body); },
      list: async (prefix) => [...objects.keys()].filter((key) => key.startsWith(prefix)),
      get: async (key) => objects.get(key)!,
    };
    const ledger = new DeletionLedger(store, "k".repeat(32));
    const key = await ledger.record("item", "u1", "i1");
    expect(key).not.toContain("u1");
    expect(objects.get(key)).not.toContain("i1");
    expect(await ledger.pending()).toHaveLength(1);
    await ledger.complete(key);
    expect(await ledger.pending()).toHaveLength(0);
  });
});
