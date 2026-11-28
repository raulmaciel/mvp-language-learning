import { handleApi } from "@/shared/api";
import { PublicError } from "@/shared/http";
import { dueInput, listDue } from "@/modules/review/service";

export async function GET(request: Request) {
  return handleApi(request, "/api/v1/me/reviews/due", async (actor) => {
    const parsed = dueInput.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) throw new PublicError("INVALID_INPUT", 400);
    return Response.json(await listDue(actor.id, parsed.data.manual === "true", parsed.data.limit));
  });
}
