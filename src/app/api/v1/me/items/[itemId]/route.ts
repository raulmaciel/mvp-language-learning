import { z } from "zod";
import { handleApi } from "@/shared/api";
import { PublicError, readJson } from "@/shared/http";
import { deleteItem, itemPatchInput, patchItem } from "@/modules/content/learner-content";

type Context = { params: Promise<{ itemId: string }> };
async function itemId(context: Context) { const id = (await context.params).itemId; if (!z.uuid().safeParse(id).success) throw new PublicError("INVALID_INPUT", 400); return id; }
export async function PATCH(request: Request, context: Context) {
  return handleApi(request, "/api/v1/me/items/{itemId}", async (actor) => Response.json(await patchItem(actor.id, await itemId(context), await readJson(request, itemPatchInput))));
}
export async function DELETE(request: Request, context: Context) {
  return handleApi(request, "/api/v1/me/items/{itemId}", async (actor) => { await deleteItem(actor.id, await itemId(context)); return new Response(null, { status: 204 }); });
}
