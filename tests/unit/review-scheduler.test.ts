import { describe, expect, it } from "vitest";
import { ratingPriority, scheduleReview } from "@/modules/review/scheduler";

describe("review scheduler", () => {
  it("orders ratings by the next due date and caps intervals", () => {
    const now = new Date("2026-01-01T12:00:00.000Z");
    const due = (["again", "hard", "good", "easy"] as const).map((rating) => scheduleReview(2, rating, now).dueAt.getTime());
    expect(due).toEqual([...due].sort((a, b) => a - b));
    expect(scheduleReview(4, "easy", now).dueAt.toISOString()).toBe("2026-01-31T12:00:00.000Z");
    expect(scheduleReview(4, "again", now).stage).toBe(0);
  });
  it("puts weaker prior ratings first on the same due date", () => {
    expect(["easy", "unrated", "again", "good", "hard"].sort((a, b) => ratingPriority[a as keyof typeof ratingPriority] - ratingPriority[b as keyof typeof ratingPriority])).toEqual(["again", "hard", "unrated", "good", "easy"]);
  });
});
