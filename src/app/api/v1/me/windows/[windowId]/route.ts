import { z } from "zod";
import { handleApi } from "@/shared/api";
import { PublicError, readJson } from "@/shared/http";
import { deleteWindow, updateWindow, windowInput } from "@/modules/profile/service";

type Context = { params: Promise<{ windowId: string }> };
async function idFrom(context: Context) {
  const id = (await context.params).windowId;
  if (!z.uuid().safeParse(id).success) throw new PublicError("INVALID_INPUT", 400);
  return id;
}

export async function PATCH(request: Request, context: Context) {
  return handleApi(request, "/api/v1/me/windows/{windowId}", async (actor) => {
    const id = await idFrom(context);
    const input = await readJson(request, windowInput);
    return Response.json(await updateWindow(actor.id, id, input));
  });
}

export async function DELETE(request: Request, context: Context) {
  return handleApi(request, "/api/v1/me/windows/{windowId}", async (actor) => {
    await deleteWindow(actor.id, await idFrom(context));
    return new Response(null, { status: 204 });
  });
}
