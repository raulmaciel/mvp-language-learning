import "@/shared/server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq, lt, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { studySession } from "@/db/schema/study";
import { material } from "@/db/schema/content";
import { learnerMaterial } from "@/db/schema/learner-content";
import { compatibleMaterial } from "@/modules/practice/activities";
import { getWindow } from "@/modules/profile/service";
import { deletionLedger } from "@/modules/privacy/deletion-ledger";
import { PublicError } from "@/shared/http";

export const startSessionInput = z.strictObject({
  activityKind: z.enum(["reading", "listening", "speaking", "writing", "review"]),
  skill: z.enum(["reading", "listening", "speaking", "writing"]),
  estimatedMinutes: z.number().int().min(1).max(180),
  windowId: z.uuid().optional(),
  materialId: z.uuid().optional(),
  learnerMaterialId: z.uuid().optional(),
}).refine((value) => !(value.materialId && value.learnerMaterialId));
export const updateSessionInput = z.strictObject({
  state: z.enum(["completed", "interrupted"]),
  actualSeconds: z.number().int().min(0).max(10800),
  comprehension: z.number().int().min(1).max(5).optional(),
  difficulty: z.number().int().min(1).max(5).optional(),
});

export type StartSessionInput = z.infer<typeof startSessionInput>;
export type UpdateSessionInput = z.infer<typeof updateSessionInput>;

function toSession(row: typeof studySession.$inferSelect) {
  return {
    id: row.id, state: row.state, activityKind: row.activityKind, skill: row.skill,
    estimatedMinutes: row.estimatedMinutes, actualSeconds: row.actualSeconds,
    ...(row.materialId ? { materialId: row.materialId } : {}),
    ...(row.learnerMaterialId ? { learnerMaterialId: row.learnerMaterialId } : {}),
    ...(row.comprehension ? { comprehension: row.comprehension } : {}),
    ...(row.perceivedDifficulty ? { difficulty: row.perceivedDifficulty } : {}),
    startedAt: row.startedAt.toISOString(),
    ...(row.endedAt ? { endedAt: row.endedAt.toISOString() } : {}),
  };
}

export async function startSession(userId: string, input: StartSessionInput) {
  if (input.materialId) {
    const [selected] = await db.select({ kind: material.kind, estimatedMinutes: material.estimatedMinutes, supportsShadowing: material.supportsShadowing }).from(material).where(and(eq(material.id, input.materialId), eq(material.available, true))).limit(1);
    if (!selected) throw new PublicError("MATERIAL_NOT_AVAILABLE", 404);
    if (!compatibleMaterial(selected, input.skill) || input.estimatedMinutes > selected.estimatedMinutes) throw new PublicError("INVALID_INPUT", 400);
  }
  if (input.learnerMaterialId) {
    const [selected] = await db.select({ id: learnerMaterial.id }).from(learnerMaterial).where(and(eq(learnerMaterial.id, input.learnerMaterialId), eq(learnerMaterial.userId, userId))).limit(1);
    if (!selected) throw new PublicError("NOT_FOUND", 404);
    if (input.skill !== "reading" && input.skill !== "listening") throw new PublicError("INVALID_INPUT", 400);
  }
  if (input.windowId) {
    const window = await getWindow(userId, input.windowId);
    if (input.estimatedMinutes > window.durationMinutes) throw new PublicError("INVALID_INPUT", 400);
    const required = input.skill === "reading" ? window.capabilities.canRead : input.skill === "writing" ? window.capabilities.canWrite : input.skill === "listening" ? window.capabilities.canListen : window.capabilities.canSpeak;
    if (!required) throw new PublicError("INVALID_INPUT", 400);
  }
  const [row] = await db.insert(studySession).values({
    id: randomUUID(), userId, availabilityWindowId: input.windowId ?? null, materialId: input.materialId ?? null, learnerMaterialId: input.learnerMaterialId ?? null, activityKind: input.activityKind,
    skill: input.skill, estimatedMinutes: input.estimatedMinutes,
  }).returning();
  return toSession(row);
}

export async function getStudySession(userId: string, id: string) {
  const [row] = await db.select().from(studySession).where(and(eq(studySession.userId, userId), eq(studySession.id, id))).limit(1);
  if (!row) throw new PublicError("NOT_FOUND", 404);
  return toSession(row);
}

export async function listSessions(userId: string, limit: number, cursor?: string) {
  let position: { startedAt: string; id: string } | undefined;
  if (cursor) {
    try {
      position = z.strictObject({ startedAt: z.iso.datetime(), id: z.uuid() }).parse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
    } catch { throw new PublicError("INVALID_CURSOR", 400); }
  }
  const condition = position ? and(
    eq(studySession.userId, userId),
    or(lt(studySession.startedAt, new Date(position.startedAt)), and(eq(studySession.startedAt, new Date(position.startedAt)), lt(studySession.id, position.id))),
  ) : eq(studySession.userId, userId);
  const rows = await db.select().from(studySession).where(condition).orderBy(desc(studySession.startedAt), desc(studySession.id)).limit(limit + 1);
  const more = rows.length > limit;
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return { items: items.map(toSession), ...(more && last ? { nextCursor: Buffer.from(JSON.stringify({ startedAt: last.startedAt.toISOString(), id: last.id })).toString("base64url") } : {}) };
}

export async function updateSession(userId: string, id: string, input: UpdateSessionInput) {
  const existing = await getStudySession(userId, id);
  if (existing.state === "completed" && input.state !== "completed") throw new PublicError("INVALID_STATE", 409);
  const [row] = await db.update(studySession).set({
    state: input.state, actualSeconds: input.actualSeconds,
    comprehension: input.comprehension ?? null, perceivedDifficulty: input.difficulty ?? null,
    endedAt: existing.endedAt ? new Date(existing.endedAt) : new Date(),
  }).where(and(eq(studySession.userId, userId), eq(studySession.id, id), eq(studySession.state, existing.state))).returning();
  if (!row) throw new PublicError("INVALID_STATE", 409);
  return toSession(row);
}

export async function resumeSession(userId: string, id: string) {
  const [row] = await db.update(studySession).set({ state: "active", endedAt: null })
    .where(and(eq(studySession.userId, userId), eq(studySession.id, id), eq(studySession.state, "interrupted"))).returning();
  if (!row) {
    await getStudySession(userId, id);
    throw new PublicError("INVALID_STATE", 409);
  }
  return toSession(row);
}

export async function deleteSession(userId: string, id: string) {
  await getStudySession(userId, id);
  let ledger;
  try { ledger = deletionLedger(); } catch { throw new PublicError("DELETION_UNAVAILABLE", 503); }
  let key: string;
  try { key = await ledger.record("session", userId, id); } catch { throw new PublicError("DELETION_UNAVAILABLE", 503); }
  const [deleted] = await db.delete(studySession).where(and(eq(studySession.userId, userId), eq(studySession.id, id))).returning({ id: studySession.id });
  if (!deleted) throw new PublicError("NOT_FOUND", 404);
  try { await ledger.complete(key); } catch { throw new PublicError("DELETION_PENDING", 503); }
}
