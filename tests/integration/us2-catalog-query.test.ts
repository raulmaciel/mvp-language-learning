import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { access } from "node:fs/promises";
import { randomUUID } from "node:crypto";

vi.mock("@/modules/auth/authorization", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/modules/auth/authorization")>()),
  requireSession: async () => ({ id: randomUUID(), role: "catalog_admin", emailVerified: true }),
}));

const ids: string[] = [];
let pool: typeof import("@/db/client").pool;
beforeAll(async () => { if (await access(".env.local").then(() => true, () => false)) process.loadEnvFile(".env.local"); ({ pool } = await import("@/db/client")); });
afterAll(async () => { if (pool && ids.length) await pool.query("DELETE FROM material WHERE id = ANY($1)", [ids]); });

describe("curated catalog API", () => {
  it("filters available material by level, topic and time with stable cursors", async () => {
    const { publishMaterial } = await import("@/modules/content/catalog-publication");
    const actor = { id: randomUUID(), role: "catalog_admin" as const, emailVerified: true };
    for (const title of ["A", "B", "C"]) {
      const row = await publishMaterial(actor, { kind: "external", title, description: "Fictitious", url: `https://example.com/${title}`, estimatedMinutes: 5, level: "beginner", topics: ["fixture-query"], sourceName: "Fictitious test fixture", accessConditions: "Open origin", license: "Link only", supportsShadowing: false });
      ids.push(row.id);
    }
    const { GET } = await import("@/app/api/v1/materials/route");
    const first = await GET(new Request("http://localhost:3000/api/v1/materials?level=beginner&topic=fixture-query&maxMinutes=5&limit=2"));
    expect(first.status).toBe(200);
    const firstPage = await first.json();
    expect(firstPage.items).toHaveLength(2);
    expect(firstPage.nextCursor).toEqual(expect.any(String));
    const next = await GET(new Request(`http://localhost:3000/api/v1/materials?level=beginner&topic=fixture-query&maxMinutes=5&limit=2&cursor=${encodeURIComponent(firstPage.nextCursor)}`));
    const secondPage = await next.json();
    expect(secondPage.items).toHaveLength(1);
    expect(new Set([...firstPage.items, ...secondPage.items].map((item: { id: string }) => item.id)).size).toBe(3);
  });
});
