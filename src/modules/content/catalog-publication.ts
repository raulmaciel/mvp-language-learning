import "@/shared/server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/db/client";
import { material, lexiconEntry } from "@/db/schema/content";
import { requireCatalogAdmin, type Actor } from "@/modules/auth/authorization";
import { PublicError } from "@/shared/http";

const level = z.enum(["beginner", "elementary", "intermediate", "advanced"]);
const httpsUrl = z.url().max(2048).refine((value) => new URL(value).protocol === "https:");
const nonempty = (max: number) => z.string().trim().min(1).max(max);

export const materialPublicationInput = z.strictObject({
  kind: z.enum(["short_text", "audio", "video", "external"]),
  title: nonempty(200), description: z.string().trim().max(1000),
  url: httpsUrl.optional(), body: nonempty(20_000).optional(), transcript: nonempty(20_000).optional(),
  estimatedMinutes: z.number().int().min(1).max(180), level,
  topics: z.array(nonempty(40)).max(12), sourceName: nonempty(200), sourceUrl: httpsUrl.optional(),
  accessConditions: nonempty(500), license: nonempty(200),
  rightsEvidenceRef: nonempty(500).optional(), rightsReviewedAt: z.iso.datetime().optional(),
  supportsShadowing: z.boolean(),
});
export type MaterialPublicationInput = z.infer<typeof materialPublicationInput>;

export const lexiconPublicationInput = z.strictObject({
  kind: z.enum(["word", "chunk"]), expression: nonempty(200), meaning: nonempty(500), level,
  topic: nonempty(40).optional(), frequencyBand: z.enum(["high", "medium", "other"]).optional(),
  frequencySource: nonempty(200).optional(), communicativeFunction: nonempty(200).optional(),
  example: nonempty(500).optional(), audioUrl: httpsUrl.optional(),
  license: nonempty(200), sourceName: nonempty(200), rightsEvidenceRef: nonempty(500).optional(),
});
export type LexiconPublicationInput = z.infer<typeof lexiconPublicationInput>;

export function validateMaterialPublication(input: unknown): MaterialPublicationInput {
  const parsed = materialPublicationInput.safeParse(input);
  if (!parsed.success) throw new PublicError("INVALID_INPUT", 400);
  const value = parsed.data;
  if ((value.body || value.transcript || value.supportsShadowing) && (!value.rightsEvidenceRef || !value.rightsReviewedAt)) throw new PublicError("RIGHTS_REQUIRED", 400);
  if (!value.body && !value.url) throw new PublicError("INVALID_INPUT", 400);
  if (value.kind === "external" && (!value.url || value.body || value.transcript)) throw new PublicError("INVALID_INPUT", 400);
  if ((value.kind === "audio" || value.kind === "video") && !value.url) throw new PublicError("INVALID_INPUT", 400);
  if (value.supportsShadowing && !value.url) throw new PublicError("INVALID_INPUT", 400);
  return value;
}

export function validateLexiconPublication(input: unknown): LexiconPublicationInput {
  const parsed = lexiconPublicationInput.safeParse(input);
  if (!parsed.success) throw new PublicError("INVALID_INPUT", 400);
  const value = parsed.data;
  if (value.frequencyBand && !value.frequencySource) throw new PublicError("FREQUENCY_SOURCE_REQUIRED", 400);
  if (value.kind === "chunk" && (!value.communicativeFunction || !value.example)) throw new PublicError("CHUNK_DETAILS_REQUIRED", 400);
  if ((value.example || value.audioUrl) && !value.rightsEvidenceRef) throw new PublicError("RIGHTS_REQUIRED", 400);
  return value;
}

function toMaterial(row: typeof material.$inferSelect) {
  return {
    id: row.id, kind: row.kind, title: row.title, description: row.description,
    ...(row.url ? { url: row.url } : {}), ...(row.body ? { body: row.body } : {}),
    ...(row.transcript ? { transcript: row.transcript } : {}),
    estimatedMinutes: row.estimatedMinutes, level: row.level, topics: row.topics,
    sourceName: row.sourceName, ...(row.sourceUrl ? { sourceUrl: row.sourceUrl } : {}),
    accessConditions: row.accessConditions, license: row.license,
    supportsShadowing: row.supportsShadowing, available: row.available,
  };
}
export { toMaterial };

export async function publishMaterial(actor: Actor, input: unknown) {
  requireCatalogAdmin(actor);
  const value = validateMaterialPublication(input);
  const [row] = await db.insert(material).values({
    id: randomUUID(), kind: value.kind, title: value.title, description: value.description,
    url: value.url ?? null, body: value.body ?? null, transcript: value.transcript ?? null,
    estimatedMinutes: value.estimatedMinutes, level: value.level, topics: value.topics,
    sourceName: value.sourceName, sourceUrl: value.sourceUrl ?? null,
    accessConditions: value.accessConditions, license: value.license,
    rightsEvidenceRef: value.rightsEvidenceRef ?? null,
    rightsReviewedAt: value.rightsReviewedAt ? new Date(value.rightsReviewedAt) : null,
    supportsShadowing: value.supportsShadowing, available: true, publishedAt: new Date(),
  }).returning();
  return toMaterial(row);
}

export async function publishLexiconEntry(actor: Actor, input: unknown) {
  requireCatalogAdmin(actor);
  const value = validateLexiconPublication(input);
  const [row] = await db.insert(lexiconEntry).values({
    id: randomUUID(), kind: value.kind, expression: value.expression, meaning: value.meaning,
    level: value.level, topic: value.topic ?? null, frequencyBand: value.frequencyBand ?? null,
    frequencySource: value.frequencySource ?? null, communicativeFunction: value.communicativeFunction ?? null,
    example: value.example ?? null, audioUrl: value.audioUrl ?? null,
    license: value.license, sourceName: value.sourceName, rightsEvidenceRef: value.rightsEvidenceRef ?? null,
    available: true, publishedAt: new Date(),
  }).returning();
  return row;
}
