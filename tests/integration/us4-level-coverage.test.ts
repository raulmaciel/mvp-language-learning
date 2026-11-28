import { expect, it } from "vitest";
import { buildCatalogFixtures } from "@/db/seeds/catalog-fixtures";
import { compatibleMaterial } from "@/modules/practice/activities";

it("offers basic reading, listening, speaking and writing in every target level", async () => {
  if (!process.env.DATABASE_URL) process.loadEnvFile(".env.local");
  const { writingInput } = await import("@/modules/practice/writing");
  const fixture = buildCatalogFixtures();
  for (const level of ["beginner", "elementary", "intermediate", "advanced"] as const) {
    const materials = fixture.materials.filter((item) => item.level === level);
    for (const skill of ["reading", "listening", "speaking"] as const) {
      expect(materials.some((item) => compatibleMaterial(item, skill)), `${level} ${skill}`).toBe(true);
    }
    expect(writingInput.safeParse({ body: "I wrote independently.", topic: level }).success, `${level} writing`).toBe(true);
  }
});
