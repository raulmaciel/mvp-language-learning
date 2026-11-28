import { z } from "zod";
import { handleApi } from "@/shared/api";
import { PublicError } from "@/shared/http";
import { deleteWriting } from "@/modules/practice/writing";

type Context = { params: Promise<{ writingId: string }> };
export async function DELETE(request: Request, context: Context) {
  return handleApi(request, "/api/v1/me/writings/{writingId}", async (actor) => {
    const writingId = (await context.params).writingId;
    if (!z.uuid().safeParse(writingId).success) throw new PublicError("INVALID_INPUT", 400);
    await deleteWriting(actor.id, writingId);
    return new Response(null, { status: 204 });
  });
}
