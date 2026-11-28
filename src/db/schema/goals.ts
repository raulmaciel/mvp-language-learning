import { integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "@/db/schema/auth";

export const learnerGoal = pgTable("learner_goal", {
  id: uuid("id").primaryKey(), userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  targetMinutesWeek: integer("target_minutes_week"), targetSessionsWeek: integer("target_sessions_week"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("learner_goal_user_unique").on(table.userId)]);
