import "@/shared/server-only";
import { requireSession, type Actor } from "@/modules/auth/authorization";
import { assertTrustedOrigin, enforceMutationLimit } from "@/shared/abuse-protection";
import { serverConfig } from "@/shared/config";
import { PublicError, publicErrorResponse } from "@/shared/http";

export async function handleApi(request: Request, route: string, action: (actor: Actor) => Promise<Response>): Promise<Response> {
  const startedAt = performance.now();
  const requestId = crypto.randomUUID();
  try {
    const actor = await requireSession(request.headers);
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      try { assertTrustedOrigin(request, serverConfig().trustedOrigins); }
      catch { throw new PublicError("UNTRUSTED_ORIGIN", 403); }
      try { await enforceMutationLimit(actor.id, request.headers.get("x-real-ip") ?? "unknown"); }
      catch { throw new PublicError("RATE_LIMITED", 429); }
    }
    const response = await action(actor);
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    return publicErrorResponse(error, route, requestId, startedAt);
  }
}
