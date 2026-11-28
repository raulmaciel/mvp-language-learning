export type ReviewRating = "again" | "hard" | "good" | "easy";

const intervals = [1, 3, 7, 14, 30] as const;

export function scheduleReview(stage: number, rating: ReviewRating, now: Date) {
  const nextStage = rating === "again" ? 0 : Math.min(intervals.length - 1, stage + (rating === "easy" ? 2 : rating === "good" ? 1 : 0));
  const dueAt = new Date(now.getTime() + intervals[nextStage] * 86_400_000);
  return { stage: nextStage, dueAt };
}

export const ratingPriority: Record<ReviewRating | "unrated", number> = {
  again: 0, hard: 1, unrated: 2, good: 3, easy: 4,
};
