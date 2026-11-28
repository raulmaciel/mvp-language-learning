import { handleApi } from "@/shared/api";
import { consumePrivacyGrant } from "@/modules/privacy/reauth";
import { exportPersonalData } from "@/modules/privacy/export";

export async function GET(request: Request) {
  return handleApi(request, "/api/v1/me/privacy/export", async (actor) => {
    await consumePrivacyGrant(actor.id, "export", request.headers.get("x-privacy-grant"));
    return new Response(JSON.stringify(await exportPersonalData(actor.id)), { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": "attachment; filename=meus-dados.json", "Cache-Control": "no-store" } });
  });
}
