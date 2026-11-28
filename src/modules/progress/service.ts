import "@/shared/server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { pool } from "@/db/client";
import { PublicError } from "@/shared/http";

export const progressInput = z.strictObject({ from: z.iso.date(), to: z.iso.date() });
export const goalInput = z.strictObject({ targetMinutesWeek: z.number().int().min(0).max(10080).optional(), targetSessionsWeek: z.number().int().min(0).max(100).optional() }).refine((value) => Object.keys(value).length > 0);
type Aggregate = { skill: string; state: string; seconds: number; sessions: number; day: string; week: string };
type Goal = { target_minutes_week: number | null; target_sessions_week: number | null; updated_at: Date };
export async function getProgress(userId: string, input: z.infer<typeof progressInput>) {
  const from = new Date(`${input.from}T00:00:00Z`), to = new Date(`${input.to}T00:00:00Z`);
  if (from > to || (to.getTime() - from.getTime()) / 86_400_000 > 366) throw new PublicError("INVALID_INPUT", 400);
  const timezone = (await pool.query<{ timezone: string }>("SELECT timezone FROM learner_profile WHERE auth_user_id=$1", [userId])).rows[0]?.timezone ?? "UTC";
  const [sessions, items, due, reviews] = await Promise.all([
    pool.query<Aggregate>(`SELECT skill,state,sum(actual_seconds)::int AS seconds,count(*)::int AS sessions,
      (started_at AT TIME ZONE $2)::date::text AS day,date_trunc('week',started_at AT TIME ZONE $2)::date::text AS week
      FROM study_session WHERE user_id=$1 AND started_at>=($3::date::timestamp AT TIME ZONE $2)
      AND started_at<((($4::date+1)::timestamp) AT TIME ZONE $2)
      GROUP BY skill,state,day,week`, [userId, timezone, input.from, input.to]),
    pool.query<{ count: number }>("SELECT count(*)::int AS count FROM study_item WHERE user_id=$1 AND known_state='unknown'", [userId]),
    pool.query<{ count: number }>("SELECT count(*)::int AS count FROM review_card WHERE user_id=$1 AND due_at<=now() AND suspended_at IS NULL", [userId]),
    pool.query<{ count: number; manual: boolean }>("SELECT count(*)::int AS count,manual FROM review_event WHERE user_id=$1 AND reviewed_at>=($3::date::timestamp AT TIME ZONE $2) AND reviewed_at<((($4::date+1)::timestamp) AT TIME ZONE $2) GROUP BY manual", [userId, timezone, input.from, input.to]),
  ]);
  const secondsBySkill = { reading: 0, listening: 0, speaking: 0, writing: 0 };
  const daily = new Map<string, number>(), weekly = new Map<string, number>();
  let totalSeconds = 0, completedActivities = 0;
  for (const row of sessions.rows) {
    totalSeconds += row.seconds;
    if (row.skill in secondsBySkill) secondsBySkill[row.skill as keyof typeof secondsBySkill] += row.seconds;
    if (row.state === "completed") completedActivities += row.sessions;
    daily.set(row.day, (daily.get(row.day) ?? 0) + row.seconds);
    weekly.set(row.week, (weekly.get(row.week) ?? 0) + row.seconds);
  }
  return { totalSeconds, secondsBySkill, completedActivities, dueReviews: due.rows[0].count, itemsInStudy: items.rows[0].count,
    daily: [...daily].sort(([a], [b]) => a.localeCompare(b)).map(([date, seconds]) => ({ date, seconds })),
    weekly: [...weekly].sort(([a], [b]) => a.localeCompare(b)).map(([week, seconds]) => ({ week, seconds })),
    reviews: { scheduled: reviews.rows.find((row) => !row.manual)?.count ?? 0, manual: reviews.rows.find((row) => row.manual)?.count ?? 0 } };
}
export async function getGoals(userId: string) {
  const row = (await pool.query<Goal>("SELECT * FROM learner_goal WHERE user_id=$1", [userId])).rows[0];
  return { targetMinutesWeek: row?.target_minutes_week ?? 0, targetSessionsWeek: row?.target_sessions_week ?? 0, ...(row ? { updatedAt: row.updated_at.toISOString() } : {}) };
}
export async function putGoals(userId: string, input: z.infer<typeof goalInput>) {
  const current = await getGoals(userId);
  await pool.query("INSERT INTO learner_goal(id,user_id,target_minutes_week,target_sessions_week) VALUES($1,$2,$3,$4) ON CONFLICT(user_id) DO UPDATE SET target_minutes_week=EXCLUDED.target_minutes_week,target_sessions_week=EXCLUDED.target_sessions_week,updated_at=now()", [randomUUID(), userId, input.targetMinutesWeek ?? current.targetMinutesWeek, input.targetSessionsWeek ?? current.targetSessionsWeek]);
  return getGoals(userId);
}
