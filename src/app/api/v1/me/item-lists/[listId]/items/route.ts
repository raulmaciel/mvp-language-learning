import { z } from "zod";
import { handleApi } from "@/shared/api";
import { PublicError, readJson } from "@/shared/http";
import { addItemToList, listItemInput } from "@/modules/content/learner-content";

type Context = { params: Promise<{ listId: string }> };
export async function POST(request: Request, context: Context) {
  return handleApi(request, "/api/v1/me/item-lists/{listId}/items", async (actor) => {
    const listId = (await context.params).listId;
    if (!z.uuid().safeParse(listId).success) throw new PublicError("INVALID_INPUT", 400);
    const { itemId } = await readJson(request, listItemInput);
    await addItemToList(actor.id, listId, itemId);
    return new Response(null, { status: 204 });
  });
}
