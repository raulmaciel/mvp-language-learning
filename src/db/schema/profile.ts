import { boolean, check, integer, jsonb, pgTable, text, time, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { user } from "@/db/schema/auth";

export const learnerProfile = pgTable("learner_profile", {
  authUserId: text("auth_user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  supportLanguage: varchar("support_language", { length: 2 }).notNull().default("pt"),
  targetLanguage: varchar("target_language", { length: 2 }).notNull().default("en"),
  level: varchar("level", { length: 16 }).notNull(),
  goals: varchar("goals", { length: 500 }).notNull(),
  interests: jsonb("interests").$type<string[]>().notNull(),
  contentPreferences: jsonb("content_preferences").$type<string[]>().notNull().default([]),
  priorExperience: varchar("prior_experience", { length: 500 }),
  difficultyBySkill: jsonb("difficulty_by_skill").$type<Record<string, number>>().notNull().default({}),
  timezone: varchar("timezone", { length: 64 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  check("profile_languages", sql`${table.supportLanguage} = 'pt' AND ${table.targetLanguage} = 'en'`),
  check("profile_level", sql`${table.level} IN ('beginner','elementary','intermediate','advanced')`),
  check("profile_interests_array", sql`jsonb_typeof(${table.interests}) = 'array'`),
]);

export const availabilityWindow = pgTable("availability_window", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  label: varchar("label", { length: 80 }).notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  recurrence: varchar("recurrence", { length: 16 }).notNull(),
  weekdays: jsonb("weekdays").$type<number[]>().notNull().default([]),
  localStartTime: time("local_start_time", { precision: 0 }),
  context: varchar("context", { length: 120 }),
  canListen: boolean("can_listen").notNull(),
  canSpeak: boolean("can_speak").notNull(),
  canRead: boolean("can_read").notNull(),
  canWrite: boolean("can_write").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  check("window_duration", sql`${table.durationMinutes} BETWEEN 1 AND 180`),
  check("window_recurrence", sql`${table.recurrence} IN ('none','daily','weekdays','weekly')`),
  check("window_capability", sql`${table.canListen} OR ${table.canSpeak} OR ${table.canRead} OR ${table.canWrite}`),
]);
