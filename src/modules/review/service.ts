import "@/shared/server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { pool } from "@/db/client";
import { PublicError } from "@/shared/http";
import { ratingPriority, scheduleReview } from "@/modules/review/scheduler";
import { validateIdempotencyKey } from "@/modules/content/learner-content";

const uuid = z.uuid();
export const createCardInput = z.strictObject({ itemId: uuid });
export const answerInput = z.strictObject({ rating: z.enum(["again", "hard", "good", "easy"]), manual: z.boolean() });
export const dueInput = z.strictObject({ manual: z.enum(["true", "false"]).default("false"), limit: z.coerce.number().int().min(1).max(50).default(20) });
export const historyInput = z.strictObject({ cardId: uuid.optional(), cursor: z.string().max(200).optional(), limit: z.coerce.number().int().min(1).max(50).default(20) });

type CardRow = { id: string; study_item_id: string; stage: number; due_at: Date; suspended_at: Date | null; created_at: Date; kind: string; expression: string; meaning: string; known_state: string; context_count: string; last_rating: keyof typeof ratingPriority | null };
type EventRow = { id: string; card_id: string; rating: string; reviewed_at: Date; previous_due_at: Date; next_due_at: Date; manual: boolean; idempotency_key: string };
const cardSelect = `SELECT c.*, i.kind, i.expression, i.meaning, i.known_state,
  (SELECT count(*) FROM item_context x WHERE x.study_item_id=i.id)::text AS context_count,
  (SELECT e.rating FROM review_event e WHERE e.card_id=c.id ORDER BY e.reviewed_at DESC,e.id DESC LIMIT 1) AS last_rating
  FROM review_card c JOIN study_item i ON i.id=c.study_item_id`;
function cardJson(row: CardRow) {
  return { id: row.id, item: { id: row.study_item_id, kind: row.kind, expression: row.expression, meaning: row.meaning, knownState: row.known_state, contextCount: Number(row.context_count) },
    dueAt: row.due_at.toISOString(), ...(row.suspended_at ? { suspendedAt: row.suspended_at.toISOString() } : {}) };
}
function eventJson(row: EventRow) { return { id: row.id, cardId: row.card_id, rating: row.rating, reviewedAt: row.reviewed_at.toISOString(), previousDueAt: row.previous_due_at.toISOString(), nextDueAt: row.next_due_at.toISOString(), manual: row.manual }; }

export async function createCard(userId: string, itemId: string) {
  const result = await pool.query<CardRow>(`${cardSelect} WHERE c.user_id=$1 AND c.study_item_id=$2`, [userId, itemId]);
  if (result.rows.length) throw new PublicError("CARD_EXISTS", 409);
  const item = await pool.query("SELECT id FROM study_item WHERE id=$1 AND user_id=$2", [itemId, userId]);
  if (!item.rowCount) throw new PublicError("NOT_FOUND", 404);
  const id = randomUUID();
  try { await pool.query("INSERT INTO review_card(id,user_id,study_item_id,due_at) VALUES($1,$2,$3,now())", [id, userId, itemId]); }
  catch (error) { if ((error as { code?: string }).code === "23505") throw new PublicError("CARD_EXISTS", 409); throw error; }
  const created = await pool.query<CardRow>(`${cardSelect} WHERE c.id=$1 AND c.user_id=$2`, [id, userId]);
  return cardJson(created.rows[0]);
}

export async function listDue(userId: string, manual: boolean, limit: number) {
  const result = await pool.query<CardRow>(`${cardSelect} WHERE c.user_id=$1 AND c.suspended_at IS NULL ${manual ? "" : "AND c.due_at <= now()"}`, [userId]);
  return result.rows.sort((a, b) => a.due_at.getTime() - b.due_at.getTime() || ratingPriority[a.last_rating ?? "unrated"] - ratingPriority[b.last_rating ?? "unrated"] || a.created_at.getTime() - b.created_at.getTime() || a.id.localeCompare(b.id)).slice(0, limit).map(cardJson);
}

export async function answerCard(userId: string, cardId: string, input: z.infer<typeof answerInput>, rawKey: string) {
  const key = validateIdempotencyKey(rawKey);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [userId]);
    const prior = await client.query<EventRow>("SELECT * FROM review_event WHERE user_id=$1 AND idempotency_key=$2", [userId, key]);
    if (prior.rows.length) {
      const event = prior.rows[0];
      if (event.card_id !== cardId || event.rating !== input.rating || event.manual !== input.manual) throw new PublicError("IDEMPOTENCY_CONFLICT", 409);
      await client.query("COMMIT");
      return { cardId, rating: event.rating, nextDueAt: event.next_due_at.toISOString(), manual: event.manual };
    }
    const card = await client.query<{ stage: number; due_at: Date; suspended_at: Date | null }>("SELECT stage,due_at,suspended_at FROM review_card WHERE id=$1 AND user_id=$2 FOR UPDATE", [cardId, userId]);
    if (!card.rows.length) throw new PublicError("NOT_FOUND", 404);
    const current = card.rows[0];
    if (current.suspended_at || (!input.manual && current.due_at.getTime() > Date.now())) throw new PublicError("CARD_NOT_DUE", 409);
    const now = new Date();
    const next = input.manual ? { stage: current.stage, dueAt: current.due_at } : scheduleReview(current.stage, input.rating, now);
    await client.query("UPDATE review_card SET stage=$1,due_at=$2,last_reviewed_at=$3 WHERE id=$4", [next.stage, next.dueAt, now, cardId]);
    await client.query("INSERT INTO review_event(id,user_id,card_id,rating,reviewed_at,previous_due_at,next_due_at,manual,idempotency_key) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)", [randomUUID(), userId, cardId, input.rating, now, current.due_at, next.dueAt, input.manual, key]);
    await client.query("COMMIT");
    return { cardId, rating: input.rating, nextDueAt: next.dueAt.toISOString(), manual: input.manual };
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}

function parseCursor(value?: string) {
  if (!value) return undefined;
  try {
    const parsed = z.strictObject({ reviewedAt: z.iso.datetime(), id: uuid }).parse(JSON.parse(Buffer.from(value, "base64url").toString("utf8")));
    return { reviewedAt: new Date(parsed.reviewedAt), id: parsed.id };
  } catch { throw new PublicError("INVALID_CURSOR", 400); }
}
export async function listHistory(userId: string, input: z.infer<typeof historyInput>) {
  if (input.cardId) {
    const own = await pool.query("SELECT id FROM review_card WHERE id=$1 AND user_id=$2", [input.cardId, userId]);
    if (!own.rowCount) throw new PublicError("NOT_FOUND", 404);
  }
  const cursor = parseCursor(input.cursor);
  const result = await pool.query<EventRow>(`SELECT * FROM review_event WHERE user_id=$1
    AND ($2::uuid IS NULL OR card_id=$2) AND ($3::timestamptz IS NULL OR (reviewed_at,id)<($3,$4::uuid))
    ORDER BY reviewed_at DESC,id DESC LIMIT $5`, [userId, input.cardId ?? null, cursor?.reviewedAt ?? null, cursor?.id ?? null, input.limit + 1]);
  const rows = result.rows.slice(0, input.limit);
  const last = rows.at(-1);
  return { items: rows.map(eventJson), ...(result.rows.length > input.limit && last ? { nextCursor: Buffer.from(JSON.stringify({ reviewedAt: last.reviewed_at.toISOString(), id: last.id })).toString("base64url") } : {}) };
}
