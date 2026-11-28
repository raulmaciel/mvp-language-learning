import { handleApi } from "@/shared/api";
import { PublicError, readJson } from "@/shared/http";
import { createWriting, listWritings, writingInput, writingPageInput } from "@/modules/practice/writing";

export async function GET(request: Request) {
  return handleApi(request, "/api/v1/me/writings", async (actor) => {
    const parsed = writingPageInput.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) throw new PublicError("INVALID_INPUT", 400);
    return Response.json(await listWritings(actor.id, parsed.data));
  });
}
export async function POST(request: Request) {
  return handleApi(request, "/api/v1/me/writings", async (actor) => {
    const result = await createWriting(actor.id, await readJson(request, writingInput), request.headers.get("Idempotency-Key") ?? "");
    return Response.json(result.writing, { status: result.status });
  });
}
