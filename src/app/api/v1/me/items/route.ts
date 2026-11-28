import { handleApi } from "@/shared/api";
import { PublicError, readJson } from "@/shared/http";
import { itemPageInput, itemSaveInput, listItems, saveItem, validateIdempotencyKey } from "@/modules/content/learner-content";

export async function GET(request: Request) {
  return handleApi(request, "/api/v1/me/items", async (actor) => {
    const parsed = itemPageInput.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) throw new PublicError("INVALID_INPUT", 400);
    return Response.json(await listItems(actor.id, parsed.data));
  });
}
export async function POST(request: Request) {
  return handleApi(request, "/api/v1/me/items", async (actor) => {
    const input = await readJson(request, itemSaveInput);
    const key = validateIdempotencyKey(request.headers.get("Idempotency-Key") ?? "");
    const result = await saveItem(actor.id, input, key);
    return Response.json(result.item, { status: result.status });
  });
}
