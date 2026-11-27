import { z } from "zod";
import { handleApi } from "@/shared/api";
import { PublicError, readJson } from "@/shared/http";
import { listSessions, startSession, startSessionInput } from "@/modules/study/sessions";

export async function GET(request: Request) {
  return handleApi(request, "/api/v1/me/sessions", async (actor) => {
    const url = new URL(request.url);
    const parsed = z.object({ limit: z.coerce.number().int().min(1).max(50).default(20), cursor: z.string().max(200).optional() }).safeParse({
      limit: url.searchParams.get("limit") ?? undefined, cursor: url.searchParams.get("cursor") ?? undefined,
    });
    if (!parsed.success) throw new PublicError("INVALID_INPUT", 400);
    return Response.json(await listSessions(actor.id, parsed.data.limit, parsed.data.cursor));
  });
}

export async function POST(request: Request) {
  return handleApi(request, "/api/v1/me/sessions", async (actor) => {
    const input = await readJson(request, startSessionInput);
    return Response.json(await startSession(actor.id, input), { status: 201 });
  });
}
