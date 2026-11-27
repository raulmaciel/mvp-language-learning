import { describe, expect, it } from "vitest";
import { suggestActivities } from "@/modules/study/suggestions";

const profile = { level: "beginner" as const, interests: ["música"] };
const silent = { canListen: false, canSpeak: false, canRead: true, canWrite: true };

describe("study suggestions", () => {
  it("offers a fixed writing prompt without catalog or AI", () => {
    const result = suggestActivities({ profile, durationMinutes: 5, capabilities: silent, materials: [], dueReviewCount: 0 });
    expect(result).toContainEqual(expect.objectContaining({ activityKind: "writing", skill: "writing", estimatedMinutes: 5, instructions: expect.stringContaining("música") }));
  });

  it("never suggests speech or audio for duration-only sessions", () => {
    const result = suggestActivities({ profile, durationMinutes: 10, materials: [{ id: "m1", kind: "audio", level: "beginner", topics: ["música"], estimatedMinutes: 8 }], dueReviewCount: 0 });
    expect(result.every((item) => item.skill !== "listening" && item.skill !== "speaking")).toBe(true);
  });

  it("respects ability and duration even with eligible materials", () => {
    const result = suggestActivities({ profile, durationMinutes: 5, capabilities: { canListen: false, canSpeak: false, canRead: false, canWrite: true }, materials: [{ id: "long", kind: "short_text", level: "beginner", topics: ["música"], estimatedMinutes: 10 }], dueReviewCount: 0 });
    expect(result.every((item) => item.skill === "writing" && item.estimatedMinutes <= 5)).toBe(true);
  });

  it("keeps every suggestion within five, ten and twenty minutes", () => {
    for (const durationMinutes of [5, 10, 20]) {
      const result = suggestActivities({ profile, durationMinutes, capabilities: silent, materials: [
        { id: "short", kind: "short_text", level: "beginner", topics: ["música"], estimatedMinutes: 5 },
        { id: "medium", kind: "short_text", level: "beginner", topics: ["música"], estimatedMinutes: 10 },
        { id: "long", kind: "short_text", level: "beginner", topics: ["música"], estimatedMinutes: 20 },
      ], dueReviewCount: 0 });
      expect(result.every((item) => item.estimatedMinutes <= durationMinutes)).toBe(true);
    }
  });

  it("prioritizes due review, matching interests and variety deterministically", () => {
    const input = { profile, durationMinutes: 20, capabilities: silent, materials: [
      { id: "other", kind: "short_text" as const, level: "beginner", topics: ["cinema"], estimatedMinutes: 10 },
      { id: "match", kind: "short_text" as const, level: "beginner", topics: ["música"], estimatedMinutes: 10 },
    ], dueReviewCount: 2 };
    const result = suggestActivities(input);
    expect(result[0]?.activityKind).toBe("review");
    expect(result.findIndex((item) => item.materialId === "match")).toBeLessThan(result.findIndex((item) => item.materialId === "other"));
    expect(suggestActivities(input)).toEqual(result);
  });
});
