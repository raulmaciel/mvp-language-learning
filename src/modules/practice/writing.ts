import "@/shared/server-only";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { pool } from "@/db/client";
import { deletionLedger } from "@/modules/privacy/deletion-ledger";
import { validateIdempotencyKey } from "@/modules/content/learner-content";
import { PublicError } from "@/shared/http";

const body = z.string().min(1).max(10_000);
export const writingInput = z.strictObject({ body, prompt: z.string().max(500).optional(), topic: z.string().max(80).optional() });
export const versionInput = z.strictObject({ body });
export const writingPageInput = z.strictObject({ limit: z.coerce.number().int().min(1).max(50).default(20), cursor: z.string().max(200).optional() });
type Document = { id: string; user_id: string; prompt: string | null; topic: string | null; create_hash: string; created_at: Date; updated_at: Date };
type Version = { id: string; document_id: string; body: string; version_number: number; created_at: Date };
function hash(value: unknown) { return createHash("sha256").update(JSON.stringify(value)).digest("hex"); }
function versionJson(row: Version) { return { id: row.id, versionNumber: row.version_number, body: row.body, createdAt: row.created_at.toISOString() }; }
async function writingJson(document: Document) {
  const versions = await pool.query<Version>("SELECT * FROM writing_version WHERE document_id=$1 ORDER BY version_number", [document.id]);
  return { id: document.id, ...(document.prompt ? { prompt: document.prompt } : {}), ...(document.topic ? { topic: document.topic } : {}), versions: versions.rows.map(versionJson), createdAt: document.created_at.toISOString(), updatedAt: document.updated_at.toISOString() };
}
export async function createWriting(userId: string, input: z.infer<typeof writingInput>, rawKey: string) {
  const key = validateIdempotencyKey(rawKey), requestHash = hash({ body: input.body, prompt: input.prompt ?? null, topic: input.topic ?? null });
  const client = await pool.connect();
  try {
    await client.query("BEGIN"); await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [userId]);
    const existing = await client.query<Document>("SELECT * FROM writing_document WHERE user_id=$1 AND create_idempotency_key=$2", [userId, key]);
    if (existing.rows.length) {
      if (existing.rows[0].create_hash !== requestHash) throw new PublicError("IDEMPOTENCY_CONFLICT", 409);
      await client.query("COMMIT"); return { writing: await writingJson(existing.rows[0]), status: 200 };
    }
    const id = randomUUID();
    const created = await client.query<Document>("INSERT INTO writing_document(id,user_id,prompt,topic,create_idempotency_key,create_hash) VALUES($1,$2,$3,$4,$5,$6) RETURNING *", [id, userId, input.prompt ?? null, input.topic ?? null, key, requestHash]);
    await client.query("INSERT INTO writing_version(id,document_id,user_id,body,version_number,idempotency_key) VALUES($1,$2,$3,$4,1,$5)", [randomUUID(), id, userId, input.body, `create:${key}`]);
    await client.query("COMMIT"); return { writing: await writingJson(created.rows[0]), status: 201 };
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}

export async function addVersion(userId: string, writingId: string, input: z.infer<typeof versionInput>, rawKey: string) {
  const key = validateIdempotencyKey(rawKey);
  const client = await pool.connect();
  try {
    await client.query("BEGIN"); await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [userId]);
    const document = await client.query<Document>("SELECT * FROM writing_document WHERE id=$1 AND user_id=$2 AND deleted_at IS NULL FOR UPDATE", [writingId, userId]);
    if (!document.rows.length) throw new PublicError("NOT_FOUND", 404);
    const prior = await client.query<Version>("SELECT * FROM writing_version WHERE user_id=$1 AND idempotency_key=$2", [userId, key]);
    if (prior.rows.length) {
      if (prior.rows[0].document_id !== writingId || prior.rows[0].body !== input.body) throw new PublicError("IDEMPOTENCY_CONFLICT", 409);
      await client.query("COMMIT"); return { version: versionJson(prior.rows[0]), status: 200 };
    }
    const next = await client.query<{ number: number }>("SELECT coalesce(max(version_number),0)+1 AS number FROM writing_version WHERE document_id=$1", [writingId]);
    const created = await client.query<Version>("INSERT INTO writing_version(id,document_id,user_id,body,version_number,idempotency_key) VALUES($1,$2,$3,$4,$5,$6) RETURNING *", [randomUUID(), writingId, userId, input.body, next.rows[0].number, key]);
    await client.query("UPDATE writing_document SET updated_at=now() WHERE id=$1", [writingId]);
    await client.query("COMMIT"); return { version: versionJson(created.rows[0]), status: 201 };
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}
function parseCursor(raw?: string) {
  if (!raw) return undefined;
  try { const parsed = z.strictObject({ createdAt: z.iso.datetime(), id: z.uuid() }).parse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8"))); return { createdAt: new Date(parsed.createdAt), id: parsed.id }; }
  catch { throw new PublicError("INVALID_CURSOR", 400); }
}
export async function listWritings(userId: string, input: z.infer<typeof writingPageInput>) {
  const cursor = parseCursor(input.cursor);
  const result = await pool.query<Document>("SELECT * FROM writing_document WHERE user_id=$1 AND deleted_at IS NULL AND ($2::timestamptz IS NULL OR (created_at,id)<($2,$3::uuid)) ORDER BY created_at DESC,id DESC LIMIT $4", [userId, cursor?.createdAt ?? null, cursor?.id ?? null, input.limit + 1]);
  const rows = result.rows.slice(0, input.limit), last = rows.at(-1);
  return { items: await Promise.all(rows.map(writingJson)), ...(last && result.rows.length > input.limit ? { nextCursor: Buffer.from(JSON.stringify({ createdAt: last.created_at.toISOString(), id: last.id })).toString("base64url") } : {}) };
}
export async function deleteWriting(userId: string, writingId: string) {
  const own = await pool.query("SELECT id FROM writing_document WHERE id=$1 AND user_id=$2 AND deleted_at IS NULL", [writingId, userId]);
  if (!own.rowCount) throw new PublicError("NOT_FOUND", 404);
  let ledger;
  try { ledger = deletionLedger(); } catch { throw new PublicError("DELETION_UNAVAILABLE", 503); }
  let marker;
  try { marker = await ledger.record("writing", userId, writingId); } catch { throw new PublicError("DELETION_UNAVAILABLE", 503); }
  const deleted = await pool.query("DELETE FROM writing_document WHERE id=$1 AND user_id=$2", [writingId, userId]);
  if (!deleted.rowCount) throw new PublicError("NOT_FOUND", 404);
  try { await ledger.complete(marker); } catch { throw new PublicError("DELETION_PENDING", 503); }
}
