import { boolean, index, integer, pgTable, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { user } from "@/db/schema/auth";
import { studyItem } from "@/db/schema/learner-content";

export const reviewCard = pgTable("review_card", {
  id: uuid("id").primaryKey(), userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  studyItemId: uuid("study_item_id").notNull().references(() => studyItem.id, { onDelete: "cascade" }),
  stage: integer("stage").notNull().default(0), dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
  lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }), suspendedAt: timestamp("suspended_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("review_card_item_unique").on(table.userId, table.studyItemId), index("review_card_due_idx").on(table.userId, table.dueAt)]);

export const reviewEvent = pgTable("review_event", {
  id: uuid("id").primaryKey(), userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  cardId: uuid("card_id").notNull().references(() => reviewCard.id, { onDelete: "cascade" }),
  rating: varchar("rating", { length: 8 }).notNull(), reviewedAt: timestamp("reviewed_at", { withTimezone: true }).notNull(),
  previousDueAt: timestamp("previous_due_at", { withTimezone: true }).notNull(), nextDueAt: timestamp("next_due_at", { withTimezone: true }).notNull(),
  manual: boolean("manual").notNull(), idempotencyKey: varchar("idempotency_key", { length: 128 }).notNull(),
}, (table) => [uniqueIndex("review_event_key_unique").on(table.userId, table.idempotencyKey), index("review_event_history_idx").on(table.userId, table.reviewedAt, table.id)]);
