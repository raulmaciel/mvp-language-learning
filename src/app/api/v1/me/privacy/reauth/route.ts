import { z } from "zod";
import { handleApi } from "@/shared/api";
import { readJson } from "@/shared/http";
import { issuePrivacyGrant } from "@/modules/privacy/reauth";

const input = z.strictObject({ password: z.string().min(1).max(128), scope: z.enum(["export", "delete"]) });

export async function POST(request: Request) {
  return handleApi(request, "/api/v1/me/privacy/reauth", async (actor) => {
    const { password, scope } = await readJson(request, input);
    return Response.json({ grant: await issuePrivacyGrant(request.headers, actor.id, password, scope), expiresInSeconds: 300 });
  });
}
