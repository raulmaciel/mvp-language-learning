import { auth } from "@/modules/auth/auth";
import { toNextJsHandler } from "better-auth/next-js";
import { consumeLimit, assertTrustedOrigin } from "@/shared/abuse-protection";
import { serverConfig } from "@/shared/config";
import { publicErrorResponse, readJson, PublicError } from "@/shared/http";
import { z } from "zod";

const handlers = toNextJsHandler(auth);
export const GET = handlers.GET;

export async function POST(request: Request): Promise<Response> {
  const startedAt = performance.now();
  try {
    assertTrustedOrigin(request, serverConfig().trustedOrigins);
    const pathname = new URL(request.url).pathname;
    if (["/api/auth/sign-in/email", "/api/auth/sign-up/email", "/api/auth/request-password-reset"].includes(pathname)) {
      const data = await readJson(request.clone(), z.object({ email: z.string().optional() }));
      const email = data.email?.trim().toLowerCase().slice(0, 254) ?? "invalid";
      const result = await consumeLimit(email, { bucket: `auth-account:${pathname}`, max: 5, windowSeconds: pathname.includes("reset") ? 3600 : 60 });
      if (!result.allowed) throw new PublicError("RATE_LIMITED", 429);
    }
    return handlers.POST(request);
  } catch (error) {
    if (error instanceof Error && error.message === "UNTRUSTED_ORIGIN") error = new PublicError("UNTRUSTED_ORIGIN", 403);
    return publicErrorResponse(error, "/api/auth", crypto.randomUUID(), startedAt);
  }
}
