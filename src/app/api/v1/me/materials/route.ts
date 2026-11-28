import { handleApi } from "@/shared/api";
import { PublicError, readJson } from "@/shared/http";
import { listLearnerMaterials, materialPageInput, materialRegistrationInput, registerMaterial, validateIdempotencyKey } from "@/modules/content/learner-content";

export async function GET(request: Request) {
  return handleApi(request, "/api/v1/me/materials", async (actor) => {
    const parsed = materialPageInput.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) throw new PublicError("INVALID_INPUT", 400);
    return Response.json(await listLearnerMaterials(actor.id, parsed.data));
  });
}
export async function POST(request: Request) {
  return handleApi(request, "/api/v1/me/materials", async (actor) => {
    const input = await readJson(request, materialRegistrationInput);
    const key = validateIdempotencyKey(request.headers.get("Idempotency-Key") ?? "");
    const result = await registerMaterial(actor.id, input, key);
    return Response.json(result.material, { status: result.status });
  });
}
