import { z } from "zod";
import { handleApi } from "@/shared/api";
import { PublicError, readJson } from "@/shared/http";
import { addContext, contextInput, listContexts, pageInput, validateIdempotencyKey } from "@/modules/content/learner-content";

type Context = { params: Promise<{ itemId: string }> };
async function itemId(context: Context) { const id = (await context.params).itemId; if (!z.uuid().safeParse(id).success) throw new PublicError("INVALID_INPUT", 400); return id; }
export async function GET(request: Request, context: Context) {
  return handleApi(request, "/api/v1/me/items/{itemId}/contexts", async (actor) => {
    const parsed = pageInput.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) throw new PublicError("INVALID_INPUT", 400);
    return Response.json(await listContexts(actor.id, await itemId(context), parsed.data));
  });
}
export async function POST(request: Request, context: Context) {
  return handleApi(request, "/api/v1/me/items/{itemId}/contexts", async (actor) => {
    const id = await itemId(context);
    const input = await readJson(request, contextInput);
    const key = validateIdempotencyKey(request.headers.get("Idempotency-Key") ?? "");
    const result = await addContext(actor.id, id, input, key);
    return Response.json(result.context, { status: result.status });
  });
}
