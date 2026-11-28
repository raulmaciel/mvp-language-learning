import { z } from "zod";
import { handleApi } from "@/shared/api";
import { PublicError, readJson } from "@/shared/http";
import { addVersion, versionInput } from "@/modules/practice/writing";

type Context = { params: Promise<{ writingId: string }> };
export async function POST(request: Request, context: Context) {
  return handleApi(request, "/api/v1/me/writings/{writingId}/versions", async (actor) => {
    const writingId = (await context.params).writingId;
    if (!z.uuid().safeParse(writingId).success) throw new PublicError("INVALID_INPUT", 400);
    const result = await addVersion(actor.id, writingId, await readJson(request, versionInput), request.headers.get("Idempotency-Key") ?? "");
    return Response.json(result.version, { status: result.status });
  });
}
