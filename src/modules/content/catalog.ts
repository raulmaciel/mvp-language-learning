import "@/shared/server-only";
import { and, desc, eq, lte, lt, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { lexiconEntry, material } from "@/db/schema/content";
import { toMaterial } from "@/modules/content/catalog-publication";
import { PublicError } from "@/shared/http";

const common = { level: z.enum(["beginner", "elementary", "intermediate", "advanced"]).optional(), topic: z.string().trim().min(1).max(40).optional(), cursor: z.string().max(200).optional(), limit: z.coerce.number().int().min(1).max(50).default(20) };
export const materialSearchInput = z.strictObject({ ...common, kind: z.enum(["short_text", "audio", "video", "external"]).optional(), maxMinutes: z.coerce.number().int().min(1).max(180).optional() });
export const lexiconSearchInput = z.strictObject({ ...common, kind: z.enum(["word", "chunk"]).optional(), frequencyBand: z.enum(["high", "medium", "other"]).optional() });
export type MaterialSearch = z.infer<typeof materialSearchInput>;
export type LexiconSearch = z.infer<typeof lexiconSearchInput>;

function parseCursor(raw?: string): { publishedAt: Date; id: string } | undefined {
  if (!raw) return;
  try {
    const value = z.strictObject({ publishedAt: z.iso.datetime(), id: z.uuid() }).parse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
    return { publishedAt: new Date(value.publishedAt), id: value.id };
  } catch { throw new PublicError("INVALID_CURSOR", 400); }
}
function encodeCursor(row: { publishedAt: Date | null; id: string }): string {
  return Buffer.from(JSON.stringify({ publishedAt: row.publishedAt!.toISOString(), id: row.id })).toString("base64url");
}

export async function listCatalogMaterials(input: MaterialSearch) {
  const cursor = parseCursor(input.cursor);
  const filters: SQL[] = [eq(material.available, true)];
  if (input.kind) filters.push(eq(material.kind, input.kind));
  if (input.level) filters.push(eq(material.level, input.level));
  if (input.topic) filters.push(sql`${material.topics} @> ${JSON.stringify([input.topic])}::jsonb`);
  if (input.maxMinutes) filters.push(lte(material.estimatedMinutes, input.maxMinutes));
  if (cursor) filters.push(or(lt(material.publishedAt, cursor.publishedAt), and(eq(material.publishedAt, cursor.publishedAt), lt(material.id, cursor.id)))!);
  const rows = await db.select().from(material).where(and(...filters)).orderBy(desc(material.publishedAt), desc(material.id)).limit(input.limit + 1);
  const items = rows.slice(0, input.limit);
  return { items: items.map(toMaterial), ...(rows.length > input.limit && items.length ? { nextCursor: encodeCursor(items.at(-1)!) } : {}) };
}

export async function listLexicon(input: LexiconSearch) {
  const cursor = parseCursor(input.cursor);
  const filters: SQL[] = [eq(lexiconEntry.available, true)];
  if (input.kind) filters.push(eq(lexiconEntry.kind, input.kind));
  if (input.level) filters.push(eq(lexiconEntry.level, input.level));
  if (input.topic) filters.push(eq(lexiconEntry.topic, input.topic));
  if (input.frequencyBand) filters.push(eq(lexiconEntry.frequencyBand, input.frequencyBand));
  if (cursor) filters.push(or(lt(lexiconEntry.publishedAt, cursor.publishedAt), and(eq(lexiconEntry.publishedAt, cursor.publishedAt), lt(lexiconEntry.id, cursor.id)))!);
  const rows = await db.select().from(lexiconEntry).where(and(...filters)).orderBy(desc(lexiconEntry.publishedAt), desc(lexiconEntry.id)).limit(input.limit + 1);
  const items = rows.slice(0, input.limit);
  return { items: items.map((row) => ({ id: row.id, kind: row.kind, expression: row.expression, meaning: row.meaning, level: row.level,
    ...(row.topic ? { topic: row.topic } : {}), ...(row.frequencyBand ? { frequencyBand: row.frequencyBand } : {}),
    ...(row.frequencySource ? { frequencySource: row.frequencySource } : {}), sourceName: row.sourceName, license: row.license,
    ...(row.communicativeFunction ? { communicativeFunction: row.communicativeFunction } : {}), ...(row.example ? { example: row.example } : {}), ...(row.audioUrl ? { audioUrl: row.audioUrl } : {}),
  })), ...(rows.length > input.limit && items.length ? { nextCursor: encodeCursor(items.at(-1)!) } : {}) };
}
