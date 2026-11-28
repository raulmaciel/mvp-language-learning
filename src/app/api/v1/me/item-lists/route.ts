import { handleApi } from "@/shared/api";
import { readJson } from "@/shared/http";
import { createList, listInput, listLists } from "@/modules/content/learner-content";

export async function GET(request: Request) { return handleApi(request, "/api/v1/me/item-lists", async (actor) => Response.json(await listLists(actor.id))); }
export async function POST(request: Request) {
  return handleApi(request, "/api/v1/me/item-lists", async (actor) => {
    const input = await readJson(request, listInput);
    return Response.json(await createList(actor.id, input.name), { status: 201 });
  });
}
