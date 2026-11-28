import "@/shared/server-only";
import { pool } from "@/db/client";
import { serverConfig } from "@/shared/config";
import { PublicError } from "@/shared/http";
import type { ExplanationInput } from "@/modules/ai/provider";
import { OpenAIProvider } from "@/modules/ai/providers/openai";
import { failRequest, requestHash, reserveCost, reserveRequest, settleRequest } from "@/modules/ai/quota";

function provider() {
  const config = serverConfig();
  if (config.AI_MODE !== "enabled" || !config.AI_API_KEY || !config.AI_MODEL) throw new PublicError("AI_UNAVAILABLE", 503);
  return new OpenAIProvider(config.AI_API_KEY, config.AI_MODEL);
}
export async function explain(userId: string, input: ExplanationInput, key: string) {
  const prompt = JSON.stringify(input);
  const reservation = await reserveRequest(userId, "explanation", requestHash("explanation", input), key, reserveCost(prompt));
  if (reservation.kind === "replay") return reservation.value;
  try {
    const result = await provider().explain(input);
    await settleRequest(userId, reservation, result);
    return result.value;
  } catch (error) { await failRequest(userId, reservation); throw error instanceof PublicError ? error : new PublicError("AI_UNAVAILABLE", 503); }
}
export async function writingFeedback(userId: string, writingVersionId: string, key: string) {
  const owned = await pool.query<{ body: string }>("SELECT v.body FROM writing_version v JOIN writing_document d ON d.id=v.document_id WHERE v.id=$1 AND v.user_id=$2 AND d.user_id=$2 AND d.deleted_at IS NULL", [writingVersionId, userId]);
  if (!owned.rows.length) throw new PublicError("NOT_FOUND", 404);
  const body = owned.rows[0].body;
  const reservation = await reserveRequest(userId, "writing_feedback", requestHash("writing_feedback", { writingVersionId }), key, reserveCost(body));
  if (reservation.kind === "replay") return reservation.value;
  try {
    const result = await provider().feedback(body);
    await settleRequest(userId, reservation, result);
    return result.value;
  } catch (error) { await failRequest(userId, reservation); throw error instanceof PublicError ? error : new PublicError("AI_UNAVAILABLE", 503); }
}
