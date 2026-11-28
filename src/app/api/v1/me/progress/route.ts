import { handleApi } from "@/shared/api";
import { PublicError } from "@/shared/http";
import { getProgress, progressInput } from "@/modules/progress/service";
export async function GET(request: Request) {
  return handleApi(request, "/api/v1/me/progress", async (actor) => {
    const parsed = progressInput.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) throw new PublicError("INVALID_INPUT", 400);
    return Response.json(await getProgress(actor.id, parsed.data));
  });
}
