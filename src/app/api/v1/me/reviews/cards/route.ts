import { handleApi } from "@/shared/api";
import { readJson } from "@/shared/http";
import { createCard, createCardInput } from "@/modules/review/service";

export async function POST(request: Request) {
  return handleApi(request, "/api/v1/me/reviews/cards", async (actor) => Response.json(await createCard(actor.id, (await readJson(request, createCardInput)).itemId), { status: 201 }));
}
