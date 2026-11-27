import { handleApi } from "@/shared/api";
import { readJson } from "@/shared/http";
import { getProfile, profileInput, saveProfile } from "@/modules/profile/service";

export async function GET(request: Request) {
  return handleApi(request, "/api/v1/me/profile", async (actor) => Response.json(await getProfile(actor.id)));
}

export async function PUT(request: Request) {
  return handleApi(request, "/api/v1/me/profile", async (actor) => {
    const input = await readJson(request, profileInput);
    return Response.json(await saveProfile(actor.id, input));
  });
}
