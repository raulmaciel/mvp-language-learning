import "@/shared/server-only";
import { createHmac } from "node:crypto";
import { pool } from "@/db/client";
import { serverConfig } from "@/shared/config";

export type LimitRule = { bucket: string; max: number; windowSeconds: number };

export function assertTrustedOrigin(request: Request, origins: readonly string[]): void {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;
  const origin = request.headers.get("origin");
  if (!origin || !origins.includes(origin)) throw new Error("UNTRUSTED_ORIGIN");
}

export async function consumeLimit(identity: string, rule: LimitRule): Promise<{ allowed: boolean; retryAfter: number | null }> {
  if (!identity || !Number.isInteger(rule.max) || rule.max < 1 || !Number.isInteger(rule.windowSeconds) || rule.windowSeconds < 1) throw new Error("Invalid rate limit request");
  const hash = createHmac("sha256", serverConfig().BETTER_AUTH_SECRET).update(identity).digest("hex");
  const windowMs = rule.windowSeconds * 1000;
  const start = new Date(Math.floor(Date.now() / windowMs) * windowMs);
  const result = await pool.query<{ attempts: number }>(`
    INSERT INTO abuse_limit (bucket, key_hash, window_start, attempts)
    VALUES ($1, $2, $3, 1)
    ON CONFLICT (bucket, key_hash, window_start)
    DO UPDATE SET attempts = abuse_limit.attempts + 1
    RETURNING attempts`, [rule.bucket, hash, start]);
  const allowed = result.rows[0].attempts <= rule.max;
  return { allowed, retryAfter: allowed ? null : Math.ceil((start.getTime() + windowMs - Date.now()) / 1000) };
}

export async function enforceMutationLimit(userId: string, ip: string): Promise<void> {
  const [account, address] = await Promise.all([
    consumeLimit(userId, { bucket: "mutation-account", max: 120, windowSeconds: 60 }),
    consumeLimit(ip, { bucket: "mutation-ip", max: 240, windowSeconds: 60 }),
  ]);
  if (!account.allowed || !address.allowed) throw new Error("RATE_LIMITED");
}
