import "@/shared/server-only";
import { createHash, randomUUID } from "node:crypto";
import { pool } from "@/db/client";
import { validateIdempotencyKey } from "@/modules/content/learner-content";
import { serverConfig } from "@/shared/config";
import { PublicError } from "@/shared/http";

type Audit = { id: string; purpose: string; request_hash: string; status: string; estimated_cost_micro_usd: number };
type Daily = { request_count: number };
type Monthly = { reserved_cost_micro_usd: number; actual_cost_micro_usd: number };
export type Reservation = { kind: "new"; auditId: string; reserveMicroUsd: number; localDate: string; monthUtc: string } | { kind: "replay"; value: unknown };
const monthUtc = () => `${new Date().toISOString().slice(0, 7)}-01`;
export function requestHash(purpose: string, body: unknown) { return createHash("sha256").update(JSON.stringify({ purpose, body })).digest("hex"); }
export function reserveCost(input: string) {
  const config = serverConfig();
  if (!config.AI_INPUT_USD_PER_MILLION || !config.AI_OUTPUT_USD_PER_MILLION) throw new PublicError("AI_UNAVAILABLE", 503);
  return Math.ceil((Buffer.byteLength(input, "utf8") + 3000) * config.AI_INPUT_USD_PER_MILLION + 600 * config.AI_OUTPUT_USD_PER_MILLION);
}
export function actualCost(inputTokens: number, outputTokens: number) {
  const config = serverConfig();
  return Math.ceil(inputTokens * (config.AI_INPUT_USD_PER_MILLION ?? 0) + outputTokens * (config.AI_OUTPUT_USD_PER_MILLION ?? 0));
}
async function localClock(userId: string) {
  const result = await pool.query<{ local_date: string; next_reset_at: Date }>(`SELECT (now() AT TIME ZONE coalesce((SELECT timezone FROM learner_profile WHERE auth_user_id=$1),'UTC'))::date::text AS local_date,
    (((now() AT TIME ZONE coalesce((SELECT timezone FROM learner_profile WHERE auth_user_id=$1),'UTC'))::date + 1)::timestamp AT TIME ZONE coalesce((SELECT timezone FROM learner_profile WHERE auth_user_id=$1),'UTC')) AS next_reset_at`, [userId]);
  return result.rows[0];
}
export async function getQuota(userId: string) {
  const config = serverConfig(), clock = await localClock(userId), month = monthUtc();
  const [daily, monthly] = await Promise.all([
    pool.query<Daily>("SELECT request_count FROM ai_usage_daily WHERE user_id=$1 AND local_date=$2", [userId, clock.local_date]),
    pool.query<Monthly>("SELECT reserved_cost_micro_usd,actual_cost_micro_usd FROM ai_usage_monthly WHERE month_utc=$1", [month]),
  ]);
  const usedToday = daily.rows[0]?.request_count ?? 0;
  const budgetUsed = (monthly.rows[0]?.reserved_cost_micro_usd ?? 0) + (monthly.rows[0]?.actual_cost_micro_usd ?? 0);
  const availability = config.AI_MODE !== "enabled" ? "unavailable" : usedToday >= config.AI_DAILY_LIMIT ? "individual_limit" : budgetUsed >= config.AI_MONTHLY_BUDGET_MICRO_USD ? "global_budget" : "available";
  return { dailyLimit: config.AI_DAILY_LIMIT, usedToday, remainingToday: Math.max(0, config.AI_DAILY_LIMIT - usedToday), nextResetAt: clock.next_reset_at.toISOString(), availability };
}
export async function reserveRequest(userId: string, purpose: "explanation" | "writing_feedback", bodyHash: string, rawKey: string, reserveMicroUsd: number): Promise<Reservation> {
  const key = validateIdempotencyKey(rawKey), config = serverConfig();
  if (config.AI_MODE !== "enabled") throw new PublicError("AI_UNAVAILABLE", 503);
  const clock = await localClock(userId), month = monthUtc(), client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(20261127)");
    const prior = await client.query<Audit>("SELECT * FROM ai_request_audit WHERE user_id=$1 AND idempotency_key=$2", [userId, key]);
    if (prior.rows.length) {
      const audit = prior.rows[0];
      if (audit.purpose !== purpose || audit.request_hash !== bodyHash) throw new PublicError("IDEMPOTENCY_CONFLICT", 409);
      if (audit.status === "completed") {
        const saved = await client.query<{ response_json: unknown }>("SELECT response_json FROM ai_request_result WHERE audit_id=$1 AND expires_at>now()", [audit.id]);
        if (!saved.rows.length) throw new PublicError("AI_UNAVAILABLE", 503);
        await client.query("COMMIT"); return { kind: "replay", value: saved.rows[0].response_json };
      }
      throw new PublicError(audit.status === "reserved" ? "AI_REQUEST_IN_PROGRESS" : "AI_UNAVAILABLE", audit.status === "reserved" ? 409 : 503);
    }
    await client.query("INSERT INTO ai_usage_daily(user_id,local_date) VALUES($1,$2) ON CONFLICT DO NOTHING", [userId, clock.local_date]);
    await client.query("INSERT INTO ai_usage_monthly(month_utc) VALUES($1) ON CONFLICT DO NOTHING", [month]);
    const daily = await client.query<Daily>("SELECT request_count FROM ai_usage_daily WHERE user_id=$1 AND local_date=$2 FOR UPDATE", [userId, clock.local_date]);
    const monthly = await client.query<Monthly>("SELECT reserved_cost_micro_usd,actual_cost_micro_usd FROM ai_usage_monthly WHERE month_utc=$1 FOR UPDATE", [month]);
    if (daily.rows[0].request_count >= config.AI_DAILY_LIMIT) throw new PublicError("AI_INDIVIDUAL_LIMIT", 429);
    if (monthly.rows[0].reserved_cost_micro_usd + monthly.rows[0].actual_cost_micro_usd + reserveMicroUsd > config.AI_MONTHLY_BUDGET_MICRO_USD) throw new PublicError("AI_GLOBAL_BUDGET", 429);
    const auditId = randomUUID();
    await client.query("UPDATE ai_usage_daily SET request_count=request_count+1,reserved_cost_micro_usd=reserved_cost_micro_usd+$1,updated_at=now() WHERE user_id=$2 AND local_date=$3", [reserveMicroUsd, userId, clock.local_date]);
    await client.query("UPDATE ai_usage_monthly SET reserved_cost_micro_usd=reserved_cost_micro_usd+$1,updated_at=now() WHERE month_utc=$2", [reserveMicroUsd, month]);
    await client.query("INSERT INTO ai_request_audit(id,user_id,idempotency_key,request_hash,purpose,provider_code,model_code,status,estimated_cost_micro_usd) VALUES($1,$2,$3,$4,$5,'openai',$6,'reserved',$7)", [auditId, userId, key, bodyHash, purpose, config.AI_MODEL, reserveMicroUsd]);
    await client.query("COMMIT"); return { kind: "new", auditId, reserveMicroUsd, localDate: clock.local_date, monthUtc: month };
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}
export async function settleRequest(userId: string, reservation: Extract<Reservation, { kind: "new" }>, result: { value: unknown; inputTokens: number; outputTokens: number }) {
  const actual = actualCost(result.inputTokens, result.outputTokens), client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("UPDATE ai_usage_daily SET reserved_cost_micro_usd=reserved_cost_micro_usd-$1,actual_cost_micro_usd=actual_cost_micro_usd+$2,updated_at=now() WHERE user_id=$3 AND local_date=$4", [reservation.reserveMicroUsd, actual, userId, reservation.localDate]);
    await client.query("UPDATE ai_usage_monthly SET reserved_cost_micro_usd=reserved_cost_micro_usd-$1,actual_cost_micro_usd=actual_cost_micro_usd+$2,updated_at=now() WHERE month_utc=$3", [reservation.reserveMicroUsd, actual, reservation.monthUtc]);
    await client.query("UPDATE ai_request_audit SET status='completed',input_tokens=$1,output_tokens=$2,estimated_cost_micro_usd=$3 WHERE id=$4 AND user_id=$5", [result.inputTokens, result.outputTokens, actual, reservation.auditId, userId]);
    await client.query("INSERT INTO ai_request_result(audit_id,response_json,expires_at) VALUES($1,$2,now()+interval '30 days')", [reservation.auditId, JSON.stringify(result.value)]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}
export async function failRequest(userId: string, reservation: Extract<Reservation, { kind: "new" }>) {
  await pool.query("UPDATE ai_request_audit SET status='failed' WHERE id=$1 AND user_id=$2 AND status='reserved'", [reservation.auditId, userId]);
}
