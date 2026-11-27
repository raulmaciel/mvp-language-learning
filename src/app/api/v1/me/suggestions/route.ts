import { z } from "zod";
import { handleApi } from "@/shared/api";
import { PublicError, readJson } from "@/shared/http";
import { capabilitiesSchema, getProfile, getWindow } from "@/modules/profile/service";
import { suggestActivities } from "@/modules/study/suggestions";

const inputSchema = z.strictObject({
  windowId: z.uuid().optional(),
  durationMinutes: z.number().int().min(1).max(180).optional(),
  capabilities: capabilitiesSchema.optional(),
}).refine((value) => Boolean(value.windowId) !== Boolean(value.durationMinutes));

export async function POST(request: Request) {
  return handleApi(request, "/api/v1/me/suggestions", async (actor) => {
    const input = await readJson(request, inputSchema);
    const profile = await getProfile(actor.id);
    const window = input.windowId ? await getWindow(actor.id, input.windowId) : null;
    const durationMinutes = window?.durationMinutes ?? input.durationMinutes;
    if (!durationMinutes) throw new PublicError("INVALID_INPUT", 400);
    return Response.json(suggestActivities({
      profile, durationMinutes,
      capabilities: input.capabilities ?? window?.capabilities,
      materials: [], dueReviewCount: 0,
    }));
  });
}
