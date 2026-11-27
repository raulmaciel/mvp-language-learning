import { describe, expect, it } from "vitest";
import { buildCatalogFixtures, countCatalogMinimum } from "@/db/seeds/catalog-fixtures";

describe("fictitious catalog fixture", () => {
  it("meets the release variety in all four levels without real works", () => {
    const fixture = buildCatalogFixtures();
    const counts = countCatalogMinimum(fixture);
    for (const level of ["beginner", "elementary", "intermediate", "advanced"] as const) {
      expect(counts[level]).toMatchObject({ shortTexts: 3, listening: 3, extraLinks: 2, shadowing: 2, documentedWords: 30, chunks: 10 });
    }
    expect(fixture.materials.every((material) => material.sourceName === "Fictitious test fixture")).toBe(true);
  });
});
