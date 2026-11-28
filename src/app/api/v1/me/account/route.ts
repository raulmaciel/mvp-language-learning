import { handleApi } from "@/shared/api";
import { consumePrivacyGrant } from "@/modules/privacy/reauth";
import { deleteAccount } from "@/modules/privacy/account-deletion";

export async function DELETE(request: Request) {
  return handleApi(request, "/api/v1/me/account", async (actor) => {
    await consumePrivacyGrant(actor.id, "delete", request.headers.get("x-privacy-grant"));
    await deleteAccount(actor.id);
    return new Response(null, { status: 204 });
  });
}
