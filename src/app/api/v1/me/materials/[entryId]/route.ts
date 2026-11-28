import { z } from "zod";
import { handleApi } from "@/shared/api";
import { PublicError, readJson } from "@/shared/http";
import { deleteLearnerMaterial, materialPatchInput, patchLearnerMaterial } from "@/modules/content/learner-content";

type Context = { params: Promise<{ entryId: string }> };
async function entryId(context: Context) { const id = (await context.params).entryId; if (!z.uuid().safeParse(id).success) throw new PublicError("INVALID_INPUT", 400); return id; }
export async function PATCH(request: Request, context: Context) {
  return handleApi(request, "/api/v1/me/materials/{entryId}", async (actor) => Response.json(await patchLearnerMaterial(actor.id, await entryId(context), await readJson(request, materialPatchInput))));
}
export async function DELETE(request: Request, context: Context) {
  return handleApi(request, "/api/v1/me/materials/{entryId}", async (actor) => { await deleteLearnerMaterial(actor.id, await entryId(context)); return new Response(null, { status: 204 }); });
}
