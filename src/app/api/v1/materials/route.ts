import { handleApi } from "@/shared/api";
import { PublicError } from "@/shared/http";
import { listCatalogMaterials, materialSearchInput } from "@/modules/content/catalog";

export async function GET(request: Request) {
  return handleApi(request, "/api/v1/materials", async () => {
    const url = new URL(request.url);
    const parsed = materialSearchInput.safeParse(Object.fromEntries(url.searchParams));
    if (!parsed.success) throw new PublicError("INVALID_INPUT", 400);
    return Response.json(await listCatalogMaterials(parsed.data));
  });
}
