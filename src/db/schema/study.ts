import { check, index, integer, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { user } from "@/db/schema/auth";
import { availabilityWindow } from "@/db/schema/profile";

export const studySession = pgTable("study_session", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  availabilityWindowId: uuid("availability_window_id").references(() => availabilityWindow.id, { onDelete: "set null" }),
  activityKind: varchar("activity_kind", { length: 16 }).notNull(),
  skill: varchar("skill", { length: 16 }).notNull(),
  materialId: uuid("material_id"),
  learnerMaterialId: uuid("learner_material_id"),
  estimatedMinutes: integer("estimated_minutes").notNull(),
  actualSeconds: integer("actual_seconds").notNull().default(0),
  state: varchar("state", { length: 16 }).notNull().default("active"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  perceivedDifficulty: integer("perceived_difficulty"),
  comprehension: integer("comprehension"),
}, (table) => [
  index("study_session_user_started_idx").on(table.userId, table.startedAt, table.id),
  check("session_kind", sql`${table.activityKind} IN ('reading','listening','speaking','writing','review')`),
  check("session_skill", sql`${table.skill} IN ('reading','listening','speaking','writing')`),
  check("session_state", sql`${table.state} IN ('active','completed','interrupted')`),
  check("session_duration", sql`${table.estimatedMinutes} BETWEEN 1 AND 180 AND ${table.actualSeconds} BETWEEN 0 AND 10800`),
]);
