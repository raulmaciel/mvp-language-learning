import { handleApi } from "@/shared/api";
import { readJson } from "@/shared/http";
import { explanationInput } from "@/modules/ai/provider";
import { explain } from "@/modules/ai/service";
export async function POST(request: Request) {
  return handleApi(request, "/api/v1/me/ai/explanations", async (actor) => Response.json(await explain(actor.id, await readJson(request, explanationInput), request.headers.get("Idempotency-Key") ?? "")));
}
