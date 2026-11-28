import { date, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { user } from "@/db/schema/auth";

export const aiUsageDaily = pgTable("ai_usage_daily", {
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }), localDate: date("local_date").notNull(),
  requestCount: integer("request_count").notNull().default(0), reservedCostMicroUsd: integer("reserved_cost_micro_usd").notNull().default(0),
  actualCostMicroUsd: integer("actual_cost_micro_usd").notNull().default(0), updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.userId, table.localDate] })]);
export const aiUsageMonthly = pgTable("ai_usage_monthly", {
  monthUtc: date("month_utc").primaryKey(), reservedCostMicroUsd: integer("reserved_cost_micro_usd").notNull().default(0),
  actualCostMicroUsd: integer("actual_cost_micro_usd").notNull().default(0), updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
export const aiRequestAudit = pgTable("ai_request_audit", {
  id: uuid("id").primaryKey(), userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  idempotencyKey: varchar("idempotency_key", { length: 128 }).notNull(), requestHash: varchar("request_hash", { length: 64 }).notNull(),
  purpose: varchar("purpose", { length: 24 }).notNull(), providerCode: varchar("provider_code", { length: 24 }).notNull(), modelCode: varchar("model_code", { length: 100 }).notNull(),
  status: varchar("status", { length: 16 }).notNull(), inputTokens: integer("input_tokens"), outputTokens: integer("output_tokens"),
  estimatedCostMicroUsd: integer("estimated_cost_micro_usd").notNull(), createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("ai_request_key_unique").on(table.userId, table.idempotencyKey), index("ai_request_created_idx").on(table.createdAt)]);
export const aiRequestResult = pgTable("ai_request_result", {
  auditId: uuid("audit_id").primaryKey().references(() => aiRequestAudit.id, { onDelete: "cascade" }),
  responseJson: jsonb("response_json").notNull(), expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
