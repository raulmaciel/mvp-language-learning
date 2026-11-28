import { index, pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { user } from "@/db/schema/auth";

export const privacyGrant = pgTable("privacy_grant", {
  tokenHash: text("token_hash").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  scope: varchar("scope", { length: 8 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("privacy_grant_expiry_idx").on(table.expiresAt)]);
