import "@/shared/server-only";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { availabilityWindow, learnerProfile } from "@/db/schema/profile";
import { PublicError } from "@/shared/http";

const level = z.enum(["beginner", "elementary", "intermediate", "advanced"]);
const skill = z.enum(["reading", "listening", "speaking", "writing"]);
const uniqueStrings = (max: number) => z.array(z.string().trim().min(1).max(40)).max(max).refine((values) => new Set(values).size === values.length);

export const profileInput = z.strictObject({
  level,
  goals: z.string().trim().min(1).max(500),
  interests: uniqueStrings(12).min(1),
  contentPreferences: z.array(z.enum(["short_text", "audio", "video"])).max(8).refine((values) => new Set(values).size === values.length).optional(),
  priorExperience: z.string().trim().max(500).optional(),
  difficultyBySkill: z.partialRecord(skill, z.number().int().min(1).max(5)).optional(),
  timezone: z.string().max(64).refine((value) => { try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; } catch { return false; } }),
});

export const capabilitiesSchema = z.strictObject({ canListen: z.boolean(), canSpeak: z.boolean(), canRead: z.boolean(), canWrite: z.boolean() })
  .refine((value) => Object.values(value).some(Boolean));
export type Capabilities = z.infer<typeof capabilitiesSchema>;

export const windowInput = z.strictObject({
  label: z.string().trim().min(1).max(80),
  durationMinutes: z.number().int().min(1).max(180),
  recurrence: z.enum(["none", "daily", "weekdays", "weekly"]),
  weekdays: z.array(z.number().int().min(1).max(7)).max(7).refine((values) => new Set(values).size === values.length).optional(),
  localStartTime: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/).optional(),
  context: z.string().trim().max(120).optional(),
  capabilities: capabilitiesSchema,
});

export type ProfileInput = z.infer<typeof profileInput>;
export type WindowInput = z.infer<typeof windowInput>;

function toProfile(row: typeof learnerProfile.$inferSelect) {
  return {
    supportLanguage: "pt" as const, targetLanguage: "en" as const,
    level: row.level, goals: row.goals, interests: row.interests,
    contentPreferences: row.contentPreferences, priorExperience: row.priorExperience ?? undefined,
    difficultyBySkill: row.difficultyBySkill, timezone: row.timezone,
  };
}

function toWindow(row: typeof availabilityWindow.$inferSelect) {
  return {
    id: row.id, label: row.label, durationMinutes: row.durationMinutes, recurrence: row.recurrence,
    weekdays: row.weekdays, localStartTime: row.localStartTime ?? undefined, context: row.context ?? undefined,
    capabilities: { canListen: row.canListen, canSpeak: row.canSpeak, canRead: row.canRead, canWrite: row.canWrite },
  };
}

export async function getProfile(userId: string) {
  const [row] = await db.select().from(learnerProfile).where(eq(learnerProfile.authUserId, userId)).limit(1);
  if (!row) throw new PublicError("PROFILE_NOT_FOUND", 404);
  return toProfile(row);
}

export async function saveProfile(userId: string, input: ProfileInput) {
  const values = {
    authUserId: userId, level: input.level, goals: input.goals, interests: input.interests,
    contentPreferences: input.contentPreferences ?? [], priorExperience: input.priorExperience ?? null,
    difficultyBySkill: input.difficultyBySkill ?? {}, timezone: input.timezone, updatedAt: new Date(),
  };
  const [row] = await db.insert(learnerProfile).values(values).onConflictDoUpdate({
    target: learnerProfile.authUserId,
    set: { level: values.level, goals: values.goals, interests: values.interests, contentPreferences: values.contentPreferences, priorExperience: values.priorExperience, difficultyBySkill: values.difficultyBySkill, timezone: values.timezone, updatedAt: values.updatedAt },
  }).returning();
  return toProfile(row);
}

export async function listWindows(userId: string) {
  const rows = await db.select().from(availabilityWindow).where(eq(availabilityWindow.userId, userId));
  return rows.map(toWindow);
}

export async function getWindow(userId: string, id: string) {
  const [row] = await db.select().from(availabilityWindow).where(and(eq(availabilityWindow.userId, userId), eq(availabilityWindow.id, id))).limit(1);
  if (!row) throw new PublicError("NOT_FOUND", 404);
  return toWindow(row);
}

export async function createWindow(userId: string, input: WindowInput) {
  const [row] = await db.insert(availabilityWindow).values({
    id: randomUUID(), userId, label: input.label, durationMinutes: input.durationMinutes, recurrence: input.recurrence,
    weekdays: input.weekdays ?? [], localStartTime: input.localStartTime ?? null, context: input.context ?? null,
    canListen: input.capabilities.canListen, canSpeak: input.capabilities.canSpeak, canRead: input.capabilities.canRead, canWrite: input.capabilities.canWrite,
  }).returning();
  return toWindow(row);
}

export async function updateWindow(userId: string, id: string, input: WindowInput) {
  const [row] = await db.update(availabilityWindow).set({
    label: input.label, durationMinutes: input.durationMinutes, recurrence: input.recurrence,
    weekdays: input.weekdays ?? [], localStartTime: input.localStartTime ?? null, context: input.context ?? null,
    canListen: input.capabilities.canListen, canSpeak: input.capabilities.canSpeak, canRead: input.capabilities.canRead, canWrite: input.capabilities.canWrite,
    updatedAt: new Date(),
  }).where(and(eq(availabilityWindow.userId, userId), eq(availabilityWindow.id, id))).returning();
  if (!row) throw new PublicError("NOT_FOUND", 404);
  return toWindow(row);
}

export async function deleteWindow(userId: string, id: string) {
  const [row] = await db.delete(availabilityWindow).where(and(eq(availabilityWindow.userId, userId), eq(availabilityWindow.id, id))).returning({ id: availabilityWindow.id });
  if (!row) throw new PublicError("NOT_FOUND", 404);
}
