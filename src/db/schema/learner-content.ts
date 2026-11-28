import { integer, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { user } from "@/db/schema/auth";
import { material, lexiconEntry } from "@/db/schema/content";

export const learnerMaterial = pgTable("learner_material", {
  id: uuid("id").primaryKey(), userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  materialId: uuid("material_id").references(() => material.id), externalUrl: varchar("external_url", { length: 2048 }), externalTitle: varchar("external_title", { length: 200 }),
  status: varchar("status", { length: 16 }).notNull().default("planned"), interestState: varchar("interest_state", { length: 20 }),
  difficultyRating: integer("difficulty_rating"), comprehensionRating: integer("comprehension_rating"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(), completedAt: timestamp("completed_at", { withTimezone: true }),
}, (table) => [uniqueIndex("learner_material_unique_catalog").on(table.userId, table.materialId)]);

export const studyItem = pgTable("study_item", {
  id: uuid("id").primaryKey(), userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  lexiconEntryId: uuid("lexicon_entry_id").references(() => lexiconEntry.id, { onDelete: "set null" }),
  kind: varchar("kind", { length: 8 }).notNull(), expression: varchar("expression", { length: 200 }).notNull(), normalizedExpression: varchar("normalized_expression", { length: 200 }).notNull(),
  meaning: varchar("meaning", { length: 500 }).notNull(), communicativeFunction: varchar("communicative_function", { length: 200 }), example: varchar("example", { length: 500 }),
  frequencyBand: varchar("frequency_band", { length: 8 }), frequencySource: varchar("frequency_source", { length: 200 }),
  knownState: varchar("known_state", { length: 8 }).notNull().default("unknown"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(), updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("study_item_unique_expression").on(table.userId, table.kind, table.normalizedExpression)]);

export const itemContext = pgTable("item_context", {
  id: uuid("id").primaryKey(), userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  studyItemId: uuid("study_item_id").notNull().references(() => studyItem.id, { onDelete: "cascade" }),
  materialId: uuid("material_id").references(() => material.id, { onDelete: "set null" }), learnerMaterialId: uuid("learner_material_id").references(() => learnerMaterial.id, { onDelete: "cascade" }),
  excerpt: varchar("excerpt", { length: 300 }), location: varchar("location", { length: 200 }), createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const contentWriteRequest = pgTable("content_write_request", {
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }), scope: varchar("scope", { length: 20 }).notNull(),
  idempotencyKey: varchar("idempotency_key", { length: 128 }).notNull(), requestHash: varchar("request_hash", { length: 64 }).notNull(),
  resultId: uuid("result_id").notNull(), contextId: uuid("context_id"), responseStatus: integer("response_status").notNull(), createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.userId, table.scope, table.idempotencyKey] })]);

export const itemList = pgTable("item_list", {
  id: uuid("id").primaryKey(), userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }), name: varchar("name", { length: 80 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const itemListEntry = pgTable("item_list_entry", {
  listId: uuid("list_id").notNull().references(() => itemList.id, { onDelete: "cascade" }), studyItemId: uuid("study_item_id").notNull().references(() => studyItem.id, { onDelete: "cascade" }), sortOrder: integer("sort_order").notNull().default(0),
}, (table) => [primaryKey({ columns: [table.listId, table.studyItemId] })]);
