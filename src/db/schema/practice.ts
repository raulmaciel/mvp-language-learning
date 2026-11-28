import { index, integer, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { user } from "@/db/schema/auth";
import { studySession } from "@/db/schema/study";
import { studyItem } from "@/db/schema/learner-content";

export const writingDocument = pgTable("writing_document", {
  id: uuid("id").primaryKey(), userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  prompt: varchar("prompt", { length: 500 }), topic: varchar("topic", { length: 80 }),
  createIdempotencyKey: varchar("create_idempotency_key", { length: 128 }).notNull(), createHash: varchar("create_hash", { length: 64 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(), updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
}, (table) => [uniqueIndex("writing_document_key_unique").on(table.userId, table.createIdempotencyKey), index("writing_document_user_created_idx").on(table.userId, table.createdAt, table.id)]);

export const writingVersion = pgTable("writing_version", {
  id: uuid("id").primaryKey(), documentId: uuid("document_id").notNull().references(() => writingDocument.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }), body: text("body").notNull(),
  versionNumber: integer("version_number").notNull(), idempotencyKey: varchar("idempotency_key", { length: 128 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("writing_version_number_unique").on(table.documentId, table.versionNumber), uniqueIndex("writing_version_key_unique").on(table.userId, table.idempotencyKey)]);

export const sessionItem = pgTable("session_item", {
  sessionId: uuid("session_id").notNull().references(() => studySession.id, { onDelete: "cascade" }),
  studyItemId: uuid("study_item_id").notNull().references(() => studyItem.id, { onDelete: "cascade" }),
  role: varchar("role", { length: 16 }).notNull(),
}, (table) => [primaryKey({ columns: [table.sessionId, table.studyItemId, table.role] })]);
