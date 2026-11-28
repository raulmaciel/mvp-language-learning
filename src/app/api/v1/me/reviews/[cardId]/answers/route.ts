import { z } from "zod";
import { handleApi } from "@/shared/api";
import { PublicError, readJson } from "@/shared/http";
import { answerCard, answerInput } from "@/modules/review/service";

type Context = { params: Promise<{ cardId: string }> };
export async function POST(request: Request, context: Context) {
  return handleApi(request, "/api/v1/me/reviews/{cardId}/answers", async (actor) => {
    const cardId = (await context.params).cardId;
    if (!z.uuid().safeParse(cardId).success) throw new PublicError("INVALID_INPUT", 400);
    return Response.json(await answerCard(actor.id, cardId, await readJson(request, answerInput), request.headers.get("Idempotency-Key") ?? ""));
  });
}
