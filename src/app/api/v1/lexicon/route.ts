import { handleApi } from "@/shared/api";
import { PublicError } from "@/shared/http";
import { lexiconSearchInput, listLexicon } from "@/modules/content/catalog";

export async function GET(request: Request) {
  return handleApi(request, "/api/v1/lexicon", async () => {
    const url = new URL(request.url);
    const parsed = lexiconSearchInput.safeParse(Object.fromEntries(url.searchParams));
    if (!parsed.success) throw new PublicError("INVALID_INPUT", 400);
    return Response.json(await listLexicon(parsed.data));
  });
}
