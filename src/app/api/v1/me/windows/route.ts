import { handleApi } from "@/shared/api";
import { readJson } from "@/shared/http";
import { createWindow, listWindows, windowInput } from "@/modules/profile/service";

export async function GET(request: Request) {
  return handleApi(request, "/api/v1/me/windows", async (actor) => Response.json(await listWindows(actor.id)));
}

export async function POST(request: Request) {
  return handleApi(request, "/api/v1/me/windows", async (actor) => {
    const input = await readJson(request, windowInput);
    return Response.json(await createWindow(actor.id, input), { status: 201 });
  });
}
