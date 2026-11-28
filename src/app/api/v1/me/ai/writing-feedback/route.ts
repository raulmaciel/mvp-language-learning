import { handleApi } from "@/shared/api";
import { readJson } from "@/shared/http";
import { feedbackInput } from "@/modules/ai/provider";
import { writingFeedback } from "@/modules/ai/service";
export async function POST(request: Request) {
  return handleApi(request, "/api/v1/me/ai/writing-feedback", async (actor) => Response.json(await writingFeedback(actor.id, (await readJson(request, feedbackInput)).writingVersionId, request.headers.get("Idempotency-Key") ?? "")));
}
