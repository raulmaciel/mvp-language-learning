import "@/shared/server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db } from "@/db/client";
import { privacyGrant } from "@/db/schema/privacy";
import { requireRecentPassword } from "@/modules/auth/authorization";
import { PublicError } from "@/shared/http";

export type PrivacyScope = "export" | "delete";
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export async function issuePrivacyGrant(headers: Headers, userId: string, password: string, scope: PrivacyScope): Promise<string> {
  await requireRecentPassword(headers, password);
  const token = randomBytes(32).toString("base64url");
  await db.insert(privacyGrant).values({ tokenHash: digest(token), userId, scope, expiresAt: new Date(Date.now() + 5 * 60_000) });
  return token;
}

export async function consumePrivacyGrant(userId: string, scope: PrivacyScope, token: string | null): Promise<void> {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new PublicError("REAUTH_REQUIRED", 403);
  const [consumed] = await db.delete(privacyGrant).where(and(eq(privacyGrant.tokenHash, digest(token)), eq(privacyGrant.userId, userId), eq(privacyGrant.scope, scope), gt(privacyGrant.expiresAt, new Date()))).returning({ tokenHash: privacyGrant.tokenHash });
  if (!consumed) throw new PublicError("REAUTH_REQUIRED", 403);
}
