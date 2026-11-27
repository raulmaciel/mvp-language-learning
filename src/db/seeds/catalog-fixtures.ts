import type { LexiconPublicationInput, MaterialPublicationInput } from "@/modules/content/catalog-publication";

const levels = ["beginner", "elementary", "intermediate", "advanced"] as const;
type Level = typeof levels[number];

export function buildCatalogFixtures(): { materials: MaterialPublicationInput[]; lexicon: LexiconPublicationInput[] } {
  const materials: MaterialPublicationInput[] = [];
  const lexicon: LexiconPublicationInput[] = [];
  for (const level of levels) {
    const common = { level, topics: ["fixture"], sourceName: "Fictitious test fixture", accessConditions: "Only in isolated tests", license: "Test-only" };
    for (let n = 1; n <= 3; n++) materials.push({ ...common, kind: "short_text", title: `${level} fictitious text ${n}`, description: "Test text", body: `Fictitious English text ${n} for ${level}.`, estimatedMinutes: 5, rightsEvidenceRef: "fixture:generated", rightsReviewedAt: "2026-01-01T00:00:00.000Z", supportsShadowing: false });
    for (let n = 1; n <= 3; n++) materials.push({ ...common, kind: "audio", title: `${level} fictitious audio ${n}`, description: "Test audio metadata", url: `https://example.com/fixture/${level}/audio-${n}`, estimatedMinutes: 8, rightsEvidenceRef: "fixture:generated", rightsReviewedAt: "2026-01-01T00:00:00.000Z", supportsShadowing: n <= 2 });
    for (let n = 1; n <= 2; n++) materials.push({ ...common, kind: "external", title: `${level} fictitious link ${n}`, description: "Test link", url: `https://example.com/fixture/${level}/link-${n}`, estimatedMinutes: 8, supportsShadowing: false });
    for (let n = 1; n <= 30; n++) lexicon.push({ kind: "word", expression: `${level} fixture word ${n}`, meaning: `Test meaning ${n}`, level, topic: "fixture", frequencyBand: "high", frequencySource: "Fictitious fixture frequency", license: "Test-only", sourceName: "Fictitious test fixture" });
    for (let n = 1; n <= 10; n++) lexicon.push({ kind: "chunk", expression: `${level} fixture chunk ${n}`, meaning: `Test meaning ${n}`, level, topic: "fixture", communicativeFunction: "Test communication", example: `Fictitious example ${n}.`, rightsEvidenceRef: "fixture:generated", license: "Test-only", sourceName: "Fictitious test fixture" });
  }
  return { materials, lexicon };
}

export function countCatalogMinimum(fixture: ReturnType<typeof buildCatalogFixtures>) {
  const result = {} as Record<Level, { shortTexts: number; listening: number; extraLinks: number; shadowing: number; documentedWords: number; chunks: number }>;
  for (const level of levels) {
    const materials = fixture.materials.filter((entry) => entry.level === level);
    const lexicon = fixture.lexicon.filter((entry) => entry.level === level);
    result[level] = {
      shortTexts: materials.filter((entry) => entry.kind === "short_text" && Boolean(entry.body)).length,
      listening: materials.filter((entry) => entry.kind === "audio" || entry.kind === "video").length,
      extraLinks: materials.filter((entry) => entry.kind === "external").length,
      shadowing: materials.filter((entry) => entry.supportsShadowing).length,
      documentedWords: lexicon.filter((entry) => entry.kind === "word" && Boolean(entry.frequencyBand && entry.frequencySource)).length,
      chunks: lexicon.filter((entry) => entry.kind === "chunk" && Boolean(entry.communicativeFunction && entry.example)).length,
    };
  }
  return result;
}
