import { handleApi } from "@/shared/api";
import { PublicError } from "@/shared/http";
import { historyInput, listHistory } from "@/modules/review/service";

export async function GET(request: Request) {
  return handleApi(request, "/api/v1/me/reviews/history", async (actor) => {
    const parsed = historyInput.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) throw new PublicError("INVALID_INPUT", 400);
    return Response.json(await listHistory(actor.id, parsed.data));
  });
}
