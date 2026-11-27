import "@/shared/server-only";
import { and, eq, type AnyColumn, type SQL } from "drizzle-orm";
import { auth } from "@/modules/auth/auth";
import { PublicError } from "@/shared/http";

export type Actor = { id: string; role: "learner" | "catalog_admin"; emailVerified: boolean };

export function requireVerifiedActor(session: { user: { id: string; emailVerified: boolean; role?: string | null }; session: { expiresAt: Date } } | null, now = new Date()): Actor {
  if (!session || session.session.expiresAt <= now || !session.user.emailVerified) throw new PublicError("UNAUTHORIZED", 401);
  return { id: session.user.id, role: session.user.role === "catalog_admin" ? "catalog_admin" : "learner", emailVerified: true };
}

export async function requireSession(headers: Headers): Promise<Actor> {
  const session = await auth.api.getSession({ headers });
  return requireVerifiedActor(session);
}

export function requireCatalogAdmin(actor: Actor): void {
  if (actor.role !== "catalog_admin") throw new PublicError("FORBIDDEN", 403);
}

// Use this predicate inside the database query, never after loading by resource ID alone.
export function ownedWhere(ownerColumn: AnyColumn, idColumn: AnyColumn, actor: Actor, id: string): SQL {
  return and(eq(ownerColumn, actor.id), eq(idColumn, id))!;
}

export async function requireRecentPassword(headers: Headers, password: string): Promise<void> {
  if (!password || password.length > 128) throw new PublicError("REAUTH_REQUIRED", 403);
  try { await auth.api.verifyPassword({ headers, body: { password } }); }
  catch { throw new PublicError("REAUTH_REQUIRED", 403); }
}
