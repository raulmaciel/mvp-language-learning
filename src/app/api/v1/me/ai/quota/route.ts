import { handleApi } from "@/shared/api";
import { getQuota } from "@/modules/ai/quota";
export async function GET(request: Request) {
  return handleApi(request, "/api/v1/me/ai/quota", async (actor) => Response.json(await getQuota(actor.id)));
}
