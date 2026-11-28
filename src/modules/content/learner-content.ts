import "@/shared/server-only";
import { createHash, randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { material, lexiconEntry } from "@/db/schema/content";
import { contentWriteRequest, itemContext, itemList, itemListEntry, learnerMaterial, studyItem } from "@/db/schema/learner-content";
import { deletionLedger } from "@/modules/privacy/deletion-ledger";
import { PublicError } from "@/shared/http";

const nonempty = (max: number) => z.string().trim().min(1).max(max);
const httpsUrl = z.url().max(2048).refine((value) => new URL(value).protocol === "https:");
const status = z.enum(["planned", "in_progress", "completed"]);
const rating = z.number().int().min(1).max(5);
const kind = z.enum(["word", "chunk"]);
const contextFields = {
  materialId: z.uuid().optional(), learnerMaterialId: z.uuid().optional(),
  excerpt: nonempty(300).optional(), location: nonempty(200).optional(),
};

export const materialRegistrationInput = z.strictObject({
  materialId: z.uuid().optional(), externalUrl: httpsUrl.optional(), externalTitle: nonempty(200).optional(),
  status: status.default("planned"), comprehension: rating.optional(), difficulty: rating.optional(),
}).refine((value) => Boolean(value.materialId) !== Boolean(value.externalUrl) && (!value.externalUrl || Boolean(value.externalTitle)) && (!value.materialId || !value.externalTitle));
export const materialPatchInput = z.strictObject({ status: status.optional(), interest: z.enum(["interesting", "neutral", "not_interesting"]).optional(), comprehension: rating.optional(), difficulty: rating.optional() }).refine((value) => Object.keys(value).length > 0);
export const itemSaveInput = z.strictObject({
  kind, expression: nonempty(200), meaning: nonempty(500), communicativeFunction: nonempty(200).optional(), example: nonempty(500).optional(),
  lexiconEntryId: z.uuid().optional(), materialId: z.uuid().optional(), learnerMaterialId: z.uuid().optional(),
  contextExcerpt: contextFields.excerpt, contextLocation: contextFields.location,
});
export const itemPatchInput = z.strictObject({ expression: nonempty(200).optional(), meaning: nonempty(500).optional(), communicativeFunction: nonempty(200).optional(), example: nonempty(500).optional(), knownState: z.enum(["unknown", "known"]).optional() }).refine((value) => Object.keys(value).length > 0);
export const contextInput = z.strictObject(contextFields).refine((value) => Object.keys(value).length > 0);
export const listInput = z.strictObject({ name: nonempty(80) });
export const listItemInput = z.strictObject({ itemId: z.uuid() });
export const pageInput = z.strictObject({ limit: z.coerce.number().int().min(1).max(50).default(20), cursor: z.string().max(200).optional() });
export const materialPageInput = pageInput.extend({ status: status.optional() });
export const itemPageInput = pageInput.extend({ kind: kind.optional(), expression: nonempty(200).optional() });
export type MaterialRegistrationInput = z.infer<typeof materialRegistrationInput>;
export type MaterialPatchInput = z.infer<typeof materialPatchInput>;
export type ItemSaveInput = z.infer<typeof itemSaveInput>;
export type ItemPatchInput = z.infer<typeof itemPatchInput>;
export type ContextInput = z.infer<typeof contextInput>;
export type PageInput = z.infer<typeof pageInput>;

export function normalizeExpression(value: string): string { return value.normalize("NFKC").trim().replace(/\s+/gu, " ").toLocaleLowerCase("en-US"); }
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, entry]) => [key, canonical(entry)]));
  return value;
}
function requestHash(scope: string, routeId: string, body: unknown): string { return createHash("sha256").update(JSON.stringify(canonical({ method: "POST", scope, routeId, body }))).digest("hex"); }
function requireKey(key: string): string { if (key.length < 8 || key.length > 128 || !/^[\x21-\x7e]+$/.test(key)) throw new PublicError("INVALID_IDEMPOTENCY_KEY", 400); return key; }
export { requireKey as validateIdempotencyKey };
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Scope = "material_register" | "item_save" | "context_add";

async function reserveWrite(tx: Transaction, userId: string, scope: Scope, key: string, hash: string) {
  const [reserved] = await tx.insert(contentWriteRequest).values({ userId, scope, idempotencyKey: requireKey(key), requestHash: hash, resultId: randomUUID(), responseStatus: 201 }).onConflictDoNothing().returning();
  if (reserved) return { reserved };
  const [existing] = await tx.select().from(contentWriteRequest).where(and(eq(contentWriteRequest.userId, userId), eq(contentWriteRequest.idempotencyKey, key))).limit(1);
  if (!existing || existing.scope !== scope || existing.requestHash !== hash) throw new PublicError("IDEMPOTENCY_CONFLICT", 409);
  return { existing };
}
async function finishWrite(tx: Transaction, userId: string, key: string, resultId: string, statusCode: number, contextId?: string) {
  await tx.update(contentWriteRequest).set({ resultId, contextId: contextId ?? null, responseStatus: statusCode }).where(and(eq(contentWriteRequest.userId, userId), eq(contentWriteRequest.idempotencyKey, key)));
}
function parseCursor(raw?: string): { createdAt: Date; id: string } | undefined {
  if (!raw) return;
  try { const value = z.strictObject({ createdAt: z.iso.datetime(), id: z.uuid() }).parse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8"))); return { createdAt: new Date(value.createdAt), id: value.id }; }
  catch { throw new PublicError("INVALID_CURSOR", 400); }
}
function cursorFor(row: { createdAt: Date; id: string }) { return Buffer.from(JSON.stringify({ createdAt: row.createdAt.toISOString(), id: row.id })).toString("base64url"); }

function toMaterial(row: typeof learnerMaterial.$inferSelect) {
  return { id: row.id, ...(row.materialId ? { materialId: row.materialId } : {}), ...(row.externalUrl ? { externalUrl: row.externalUrl, externalTitle: row.externalTitle } : {}),
    status: row.status, ...(row.interestState ? { interest: row.interestState } : {}), ...(row.comprehensionRating ? { comprehension: row.comprehensionRating } : {}),
    ...(row.difficultyRating ? { difficulty: row.difficultyRating } : {}), createdAt: row.createdAt.toISOString(), ...(row.completedAt ? { completedAt: row.completedAt.toISOString() } : {}) };
}
function toItem(row: typeof studyItem.$inferSelect, contextCount: number) {
  return { id: row.id, kind: row.kind, expression: row.expression, meaning: row.meaning, knownState: row.knownState, contextCount,
    ...(row.lexiconEntryId ? { lexiconEntryId: row.lexiconEntryId } : {}), ...(row.communicativeFunction ? { communicativeFunction: row.communicativeFunction } : {}), ...(row.example ? { example: row.example } : {}) };
}
function toContext(row: typeof itemContext.$inferSelect) {
  return { id: row.id, itemId: row.studyItemId, ...(row.materialId ? { materialId: row.materialId } : {}), ...(row.learnerMaterialId ? { learnerMaterialId: row.learnerMaterialId } : {}),
    ...(row.excerpt ? { excerpt: row.excerpt } : {}), ...(row.location ? { location: row.location } : {}), createdAt: row.createdAt.toISOString() };
}

async function checkMaterialSource(tx: Transaction, userId: string, materialId?: string, learnerMaterialId?: string) {
  if (materialId) {
    const [row] = await tx.select({ id: material.id }).from(material).where(and(eq(material.id, materialId), eq(material.available, true))).limit(1);
    if (!row) throw new PublicError("NOT_FOUND", 404);
  }
  if (learnerMaterialId) {
    const [row] = await tx.select({ id: learnerMaterial.id }).from(learnerMaterial).where(and(eq(learnerMaterial.userId, userId), eq(learnerMaterial.id, learnerMaterialId))).limit(1);
    if (!row) throw new PublicError("NOT_FOUND", 404);
  }
}

export async function getLearnerMaterial(userId: string, id: string) {
  const [row] = await db.select().from(learnerMaterial).where(and(eq(learnerMaterial.userId, userId), eq(learnerMaterial.id, id))).limit(1);
  if (!row) throw new PublicError("NOT_FOUND", 404);
  return toMaterial(row);
}
export async function registerMaterial(userId: string, input: MaterialRegistrationInput, key: string) {
  const hash = requestHash("material_register", "/me/materials", input);
  const result = await db.transaction(async (tx) => {
    const reservation = await reserveWrite(tx, userId, "material_register", key, hash);
    if (reservation.existing) return { id: reservation.existing.resultId, status: 200 };
    await checkMaterialSource(tx, userId, input.materialId);
    const candidate = randomUUID();
    const [inserted] = await tx.insert(learnerMaterial).values({ id: candidate, userId, materialId: input.materialId ?? null, externalUrl: input.externalUrl ?? null, externalTitle: input.externalTitle ?? null,
      status: input.status, comprehensionRating: input.comprehension ?? null, difficultyRating: input.difficulty ?? null, completedAt: input.status === "completed" ? new Date() : null,
    }).onConflictDoNothing().returning({ id: learnerMaterial.id });
    const [existing] = inserted ? [inserted] : await tx.select({ id: learnerMaterial.id }).from(learnerMaterial).where(and(eq(learnerMaterial.userId, userId), eq(learnerMaterial.materialId, input.materialId!))).limit(1);
    if (!existing) throw new PublicError("CONFLICT", 409);
    const statusCode = inserted ? 201 : 200;
    await finishWrite(tx, userId, key, existing.id, statusCode);
    return { id: existing.id, status: statusCode };
  });
  return { material: await getLearnerMaterial(userId, result.id), status: result.status };
}
export async function listLearnerMaterials(userId: string, input: z.infer<typeof materialPageInput>) {
  const cursor = parseCursor(input.cursor);
  const filters: SQL[] = [eq(learnerMaterial.userId, userId)];
  if (input.status) filters.push(eq(learnerMaterial.status, input.status));
  if (cursor) filters.push(or(lt(learnerMaterial.createdAt, cursor.createdAt), and(eq(learnerMaterial.createdAt, cursor.createdAt), lt(learnerMaterial.id, cursor.id)))!);
  const rows = await db.select().from(learnerMaterial).where(and(...filters)).orderBy(desc(learnerMaterial.createdAt), desc(learnerMaterial.id)).limit(input.limit + 1);
  const items = rows.slice(0, input.limit);
  return { items: items.map(toMaterial), ...(rows.length > input.limit && items.length ? { nextCursor: cursorFor(items.at(-1)!) } : {}) };
}
export async function patchLearnerMaterial(userId: string, id: string, input: MaterialPatchInput) {
  const [row] = await db.update(learnerMaterial).set({ ...(input.status ? { status: input.status, completedAt: input.status === "completed" ? new Date() : null } : {}),
    ...(input.interest ? { interestState: input.interest } : {}), ...(input.comprehension ? { comprehensionRating: input.comprehension } : {}), ...(input.difficulty ? { difficultyRating: input.difficulty } : {}),
  }).where(and(eq(learnerMaterial.userId, userId), eq(learnerMaterial.id, id))).returning();
  if (!row) throw new PublicError("NOT_FOUND", 404);
  return toMaterial(row);
}

async function deleteWithLedger(scope: "material" | "item", userId: string, id: string, operation: () => Promise<void>) {
  let ledger;
  try { ledger = deletionLedger(); } catch { throw new PublicError("DELETION_UNAVAILABLE", 503); }
  let key: string;
  try { key = await ledger.record(scope, userId, id); } catch { throw new PublicError("DELETION_UNAVAILABLE", 503); }
  await operation();
  try { await ledger.complete(key); } catch { throw new PublicError("DELETION_PENDING", 503); }
}
export async function deleteLearnerMaterial(userId: string, id: string) {
  await getLearnerMaterial(userId, id);
  await deleteWithLedger("material", userId, id, async () => {
    await db.delete(learnerMaterial).where(and(eq(learnerMaterial.userId, userId), eq(learnerMaterial.id, id)));
  });
}

export async function getItem(userId: string, id: string) {
  const [row] = await db.select().from(studyItem).where(and(eq(studyItem.userId, userId), eq(studyItem.id, id))).limit(1);
  if (!row) throw new PublicError("NOT_FOUND", 404);
  const [total] = await db.select({ count: count() }).from(itemContext).where(and(eq(itemContext.userId, userId), eq(itemContext.studyItemId, id)));
  return toItem(row, total.count);
}

export async function saveItem(userId: string, input: ItemSaveInput, key: string) {
  const hash = requestHash("item_save", "/me/items", input);
  const result = await db.transaction(async (tx) => {
    const reservation = await reserveWrite(tx, userId, "item_save", key, hash);
    if (reservation.existing) return { id: reservation.existing.resultId, status: 200 };
    await checkMaterialSource(tx, userId, input.materialId, input.learnerMaterialId);
    let lexicon: typeof lexiconEntry.$inferSelect | undefined;
    if (input.lexiconEntryId) {
      [lexicon] = await tx.select().from(lexiconEntry).where(and(eq(lexiconEntry.id, input.lexiconEntryId), eq(lexiconEntry.available, true))).limit(1);
      if (!lexicon || lexicon.kind !== input.kind || normalizeExpression(lexicon.expression) !== normalizeExpression(input.expression)) throw new PublicError("NOT_FOUND", 404);
    }
    const candidate = randomUUID();
    const [inserted] = await tx.insert(studyItem).values({ id: candidate, userId, kind: input.kind, expression: input.expression, normalizedExpression: normalizeExpression(input.expression), meaning: input.meaning,
      communicativeFunction: input.communicativeFunction ?? lexicon?.communicativeFunction ?? null, example: input.example ?? lexicon?.example ?? null,
      lexiconEntryId: input.lexiconEntryId ?? null, frequencyBand: lexicon?.frequencyBand ?? null, frequencySource: lexicon?.frequencySource ?? null,
    }).onConflictDoNothing().returning({ id: studyItem.id });
    const [item] = inserted ? [inserted] : await tx.select({ id: studyItem.id }).from(studyItem).where(and(eq(studyItem.userId, userId), eq(studyItem.kind, input.kind), eq(studyItem.normalizedExpression, normalizeExpression(input.expression)))).limit(1);
    if (!item) throw new PublicError("CONFLICT", 409);
    let contextId: string | undefined;
    if (input.materialId || input.learnerMaterialId || input.contextExcerpt || input.contextLocation) {
      contextId = randomUUID();
      await tx.insert(itemContext).values({ id: contextId, userId, studyItemId: item.id, materialId: input.materialId ?? null, learnerMaterialId: input.learnerMaterialId ?? null, excerpt: input.contextExcerpt ?? null, location: input.contextLocation ?? null });
    }
    const statusCode = inserted ? 201 : 200;
    await finishWrite(tx, userId, key, item.id, statusCode, contextId);
    return { id: item.id, status: statusCode };
  });
  return { item: await getItem(userId, result.id), status: result.status };
}
export async function listItems(userId: string, input: z.infer<typeof itemPageInput>) {
  const cursor = parseCursor(input.cursor);
  const filters: SQL[] = [eq(studyItem.userId, userId)];
  if (input.kind) filters.push(eq(studyItem.kind, input.kind));
  if (input.expression) filters.push(eq(studyItem.normalizedExpression, normalizeExpression(input.expression)));
  if (cursor) filters.push(or(lt(studyItem.createdAt, cursor.createdAt), and(eq(studyItem.createdAt, cursor.createdAt), lt(studyItem.id, cursor.id)))!);
  const rows = await db.select().from(studyItem).where(and(...filters)).orderBy(desc(studyItem.createdAt), desc(studyItem.id)).limit(input.limit + 1);
  const items = rows.slice(0, input.limit);
  const ids = items.map((row) => row.id);
  const counts = ids.length ? await db.select({ id: itemContext.studyItemId, total: count() }).from(itemContext).where(and(eq(itemContext.userId, userId), inArray(itemContext.studyItemId, ids))).groupBy(itemContext.studyItemId) : [];
  const byId = new Map(counts.map((entry) => [entry.id, entry.total]));
  return { items: items.map((row) => toItem(row, byId.get(row.id) ?? 0)), ...(rows.length > input.limit && items.length ? { nextCursor: cursorFor(items.at(-1)!) } : {}) };
}
export async function patchItem(userId: string, id: string, input: ItemPatchInput) {
  try {
    const [row] = await db.update(studyItem).set({ ...(input.expression ? { expression: input.expression, normalizedExpression: normalizeExpression(input.expression) } : {}),
      ...(input.meaning ? { meaning: input.meaning } : {}), ...(input.communicativeFunction ? { communicativeFunction: input.communicativeFunction } : {}),
      ...(input.example ? { example: input.example } : {}), ...(input.knownState ? { knownState: input.knownState } : {}), updatedAt: new Date(),
    }).where(and(eq(studyItem.userId, userId), eq(studyItem.id, id))).returning();
    if (!row) throw new PublicError("NOT_FOUND", 404);
    return getItem(userId, row.id);
  } catch (error) { if ((error as { cause?: { code?: string } }).cause?.code === "23505") throw new PublicError("CONFLICT", 409); throw error; }
}
export async function deleteItem(userId: string, id: string) {
  await getItem(userId, id);
  await deleteWithLedger("item", userId, id, async () => { await db.delete(studyItem).where(and(eq(studyItem.userId, userId), eq(studyItem.id, id))); });
}

export async function addContext(userId: string, itemId: string, input: ContextInput, key: string) {
  const hash = requestHash("context_add", itemId, input);
  const result = await db.transaction(async (tx) => {
    const reservation = await reserveWrite(tx, userId, "context_add", key, hash);
    if (reservation.existing) return { id: reservation.existing.contextId!, status: 200 };
    const [item] = await tx.select({ id: studyItem.id }).from(studyItem).where(and(eq(studyItem.userId, userId), eq(studyItem.id, itemId))).limit(1);
    if (!item) throw new PublicError("NOT_FOUND", 404);
    await checkMaterialSource(tx, userId, input.materialId, input.learnerMaterialId);
    const id = randomUUID();
    await tx.insert(itemContext).values({ id, userId, studyItemId: itemId, materialId: input.materialId ?? null, learnerMaterialId: input.learnerMaterialId ?? null, excerpt: input.excerpt ?? null, location: input.location ?? null });
    await finishWrite(tx, userId, key, itemId, 201, id);
    return { id, status: 201 };
  });
  const [row] = await db.select().from(itemContext).where(and(eq(itemContext.userId, userId), eq(itemContext.studyItemId, itemId), eq(itemContext.id, result.id))).limit(1);
  if (!row) throw new PublicError("NOT_FOUND", 404);
  return { context: toContext(row), status: result.status };
}
export async function listContexts(userId: string, itemId: string, input: PageInput) {
  await getItem(userId, itemId);
  const cursor = parseCursor(input.cursor);
  const filters: SQL[] = [eq(itemContext.userId, userId), eq(itemContext.studyItemId, itemId)];
  if (cursor) filters.push(or(lt(itemContext.createdAt, cursor.createdAt), and(eq(itemContext.createdAt, cursor.createdAt), lt(itemContext.id, cursor.id)))!);
  const rows = await db.select().from(itemContext).where(and(...filters)).orderBy(desc(itemContext.createdAt), desc(itemContext.id)).limit(input.limit + 1);
  const items = rows.slice(0, input.limit);
  return { items: items.map(toContext), ...(rows.length > input.limit && items.length ? { nextCursor: cursorFor(items.at(-1)!) } : {}) };
}

export async function createList(userId: string, name: string) {
  const [row] = await db.insert(itemList).values({ id: randomUUID(), userId, name }).returning();
  return { id: row.id, name: row.name, itemIds: [] as string[] };
}
export async function listLists(userId: string) {
  const lists = await db.select().from(itemList).where(eq(itemList.userId, userId)).orderBy(desc(itemList.createdAt), desc(itemList.id));
  const result = [];
  for (const list of lists) {
    const entries = await db.select({ id: itemListEntry.studyItemId }).from(itemListEntry).where(eq(itemListEntry.listId, list.id)).orderBy(asc(itemListEntry.sortOrder));
    result.push({ id: list.id, name: list.name, itemIds: entries.map((entry) => entry.id) });
  }
  return result;
}
export async function addItemToList(userId: string, listId: string, itemId: string) {
  await db.transaction(async (tx) => {
    const [list] = await tx.select({ id: itemList.id }).from(itemList).where(and(eq(itemList.userId, userId), eq(itemList.id, listId))).limit(1);
    const [item] = await tx.select({ id: studyItem.id }).from(studyItem).where(and(eq(studyItem.userId, userId), eq(studyItem.id, itemId))).limit(1);
    if (!list || !item) throw new PublicError("NOT_FOUND", 404);
    const [maximum] = await tx.select({ value: sql<number>`coalesce(max(${itemListEntry.sortOrder}), -1)` }).from(itemListEntry).where(eq(itemListEntry.listId, listId));
    await tx.insert(itemListEntry).values({ listId, studyItemId: itemId, sortOrder: Number(maximum.value) + 1 }).onConflictDoNothing();
  });
}
