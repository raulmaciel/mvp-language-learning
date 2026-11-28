import { handleApi } from "@/shared/api";
import { readJson } from "@/shared/http";
import { getGoals, goalInput, putGoals } from "@/modules/progress/service";
export async function GET(request: Request) { return handleApi(request, "/api/v1/me/goals", async (actor) => Response.json(await getGoals(actor.id))); }
export async function PUT(request: Request) { return handleApi(request, "/api/v1/me/goals", async (actor) => Response.json(await putGoals(actor.id, await readJson(request, goalInput)))); }
