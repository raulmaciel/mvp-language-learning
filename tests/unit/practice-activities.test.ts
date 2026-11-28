import { expect, it } from "vitest";
import { compatibleMaterial, readingQuestions } from "@/modules/practice/activities";

it("limits shadowing to approved audio and offers questions only with two minutes remaining", () => {
  expect(compatibleMaterial({ kind: "audio", estimatedMinutes: 5, supportsShadowing: false }, "speaking")).toBe(false);
  expect(compatibleMaterial({ kind: "audio", estimatedMinutes: 5, supportsShadowing: true }, "speaking")).toBe(true);
  expect(compatibleMaterial({ kind: "short_text", estimatedMinutes: 5, supportsShadowing: false }, "reading")).toBe(true);
  expect(readingQuestions(1.99)).toEqual([]);
  expect(readingQuestions(2)).toHaveLength(2);
});
