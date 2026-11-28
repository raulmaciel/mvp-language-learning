import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { access } from "node:fs/promises";
import type { Actor } from "@/modules/auth/authorization";

const admin: Actor = { id: randomUUID(), role: "catalog_admin", emailVerified: true };
const learner: Actor = { ...admin, role: "learner" };
const created: string[] = [];
const contentUser = randomUUID();
let pool: typeof import("@/db/client").pool;

beforeAll(async () => {
  if (await access(".env.local").then(() => true, () => false)) process.loadEnvFile(".env.local");
  ({ pool } = await import("@/db/client"));
  await pool.query("INSERT INTO auth_user(id,name,email) VALUES($1,'Conteúdo',$2)", [contentUser, `${contentUser}@example.test`]);
});
afterAll(async () => {
  if (pool && created.length) await pool.query("DELETE FROM material WHERE id = ANY($1)", [created]);
  if (pool) await pool.query("DELETE FROM auth_user WHERE id=$1", [contentUser]);
});

describe("personal content isolation", () => {
  it("normalizes NFKC, spaces and English case before unique insertion under concurrency", async () => {
    const { normalizeExpression, saveItem } = await import("@/modules/content/learner-content");
    expect(normalizeExpression("  ＨＥＬＬＯ   World  ")).toBe("hello world");
    const results = await Promise.all([
      saveItem(contentUser, { kind: "word", expression: " ＨＥＬＬＯ   World ", meaning: "olá" }, randomUUID()),
      saveItem(contentUser, { kind: "word", expression: "hello world", meaning: "diferente" }, randomUUID()),
    ]);
    expect(new Set(results.map((entry) => entry.item.id)).size).toBe(1);
  });

  it("rejects unauthenticated catalog access and hides another account's item", async () => {
    const { GET } = await import("@/app/api/v1/materials/route");
    expect((await GET(new Request("http://localhost:3000/api/v1/materials"))).status).toBe(401);
    const { getItem, getLearnerMaterial, listItems, listLearnerMaterials, materialRegistrationInput, registerMaterial } = await import("@/modules/content/learner-content");
    const rows = await pool.query<{ id: string }>("SELECT id FROM study_item WHERE user_id=$1 LIMIT 1", [contentUser]);
    if (rows.rows[0]) await expect(getItem(randomUUID(), rows.rows[0].id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    const own = await registerMaterial(contentUser, { externalUrl: "https://example.com/private", externalTitle: "Private", status: "planned" }, randomUUID());
    await expect(getLearnerMaterial(randomUUID(), own.material.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await listLearnerMaterials(randomUUID(), { limit: 20 })).items).toHaveLength(0);
    expect((await listItems(randomUUID(), { limit: 20 })).items).toHaveLength(0);
    expect(materialRegistrationInput.safeParse({ externalUrl: "http://127.0.0.1/private", externalTitle: "Unsafe", status: "planned" }).success).toBe(false);
  });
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
    const { publishMaterial, validateMaterialPublication } = await import("@/modules/content/catalog-publication");
    expect(() => validateMaterialPublication({ kind: "short_text", title: "No text", description: "Metadata", estimatedMinutes: 5, level: "beginner", topics: [], sourceName: "Teste", accessConditions: "At origin", license: "Link only", supportsShadowing: false })).toThrow();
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
