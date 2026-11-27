import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { access } from "node:fs/promises";
import type { Actor } from "@/modules/auth/authorization";

const admin: Actor = { id: randomUUID(), role: "catalog_admin", emailVerified: true };
const learner: Actor = { ...admin, role: "learner" };
const created: string[] = [];
let pool: typeof import("@/db/client").pool;

beforeAll(async () => {
  if (await access(".env.local").then(() => true, () => false)) process.loadEnvFile(".env.local");
  ({ pool } = await import("@/db/client"));
});
afterAll(async () => {
  if (pool && created.length) await pool.query("DELETE FROM material WHERE id = ANY($1)", [created]);
});

describe("catalog rights and publication", () => {
  it("restricts publication to admins and refuses reproduced text without rights evidence", async () => {
    const { publishMaterial } = await import("@/modules/content/catalog-publication");
    const input = { kind: "short_text" as const, title: "Texto de teste", description: "Fictício", body: "Hello world", estimatedMinutes: 5, level: "beginner" as const, topics: ["music"], sourceName: "Teste", accessConditions: "Livre para testes", license: "Test-only", rightsEvidenceRef: "fixture:rights", rightsReviewedAt: new Date().toISOString(), supportsShadowing: false };
    await expect(publishMaterial(learner, input)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(publishMaterial(admin, { ...input, rightsEvidenceRef: undefined })).rejects.toMatchObject({ code: "RIGHTS_REQUIRED" });
    const published = await publishMaterial(admin, input);
    created.push(published.id);
    expect(published.body).toBe("Hello world");
    expect(published.sourceName).toBe("Teste");
  });

  it("publishes metadata and link without storing an external work", async () => {
    const { publishMaterial } = await import("@/modules/content/catalog-publication");
    const published = await publishMaterial(admin, { kind: "external", title: "Link de teste", description: "Metadados", url: "https://example.com/audio", estimatedMinutes: 8, level: "beginner", topics: ["music"], sourceName: "Exemplo", sourceUrl: "https://example.com", accessConditions: "Abrir no site de origem", license: "Link only", supportsShadowing: false });
    created.push(published.id);
    expect(published).not.toHaveProperty("body");
    expect(published.url).toBe("https://example.com/audio");
  });

  it("requires a frequency source for words and function/example for chunks", async () => {
    const { validateLexiconPublication } = await import("@/modules/content/catalog-publication");
    expect(() => validateLexiconPublication({ kind: "word", expression: "hello", meaning: "olá", level: "beginner", sourceName: "Teste", license: "Test-only", frequencyBand: "high" })).toThrow();
    expect(() => validateLexiconPublication({ kind: "chunk", expression: "How are you?", meaning: "Como vai?", level: "beginner", sourceName: "Teste", license: "Test-only" })).toThrow();
  });
});
