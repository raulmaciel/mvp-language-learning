import { z } from "zod";
import { handleApi } from "@/shared/api";
import { PublicError, readJson } from "@/shared/http";
import { deleteSession, updateSession, updateSessionInput } from "@/modules/study/sessions";

type Context = { params: Promise<{ sessionId: string }> };
async function idFrom(context: Context) {
  const id = (await context.params).sessionId;
  if (!z.uuid().safeParse(id).success) throw new PublicError("INVALID_INPUT", 400);
  return id;
}

export async function PATCH(request: Request, context: Context) {
  return handleApi(request, "/api/v1/me/sessions/{sessionId}", async (actor) => {
    const id = await idFrom(context);
    const input = await readJson(request, updateSessionInput);
    return Response.json(await updateSession(actor.id, id, input));
  });
}

export async function DELETE(request: Request, context: Context) {
  return handleApi(request, "/api/v1/me/sessions/{sessionId}", async (actor) => {
    await deleteSession(actor.id, await idFrom(context));
    return new Response(null, { status: 204 });
  });
}
