import { z } from "zod";
import { handleApi } from "@/shared/api";
import { PublicError } from "@/shared/http";
import { resumeSession } from "@/modules/study/sessions";

type Context = { params: Promise<{ sessionId: string }> };

export async function POST(request: Request, context: Context) {
  return handleApi(request, "/api/v1/me/sessions/{sessionId}/resume", async (actor) => {
    const id = (await context.params).sessionId;
    if (!z.uuid().safeParse(id).success) throw new PublicError("INVALID_INPUT", 400);
    return Response.json(await resumeSession(actor.id, id));
  });
}
