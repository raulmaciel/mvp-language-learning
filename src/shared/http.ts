import "@/shared/server-only";
import { z, type ZodType } from "zod";
import { logEvent } from "@/shared/logger";

export class PublicError extends Error {
  constructor(public readonly code: string, public readonly status: number) { super(code); }
}

export async function readJson<T>(request: Request, schema: ZodType<T>, maxBytes = 16_384): Promise<T> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) throw new PublicError("INVALID_CONTENT_TYPE", 415);
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) throw new PublicError("BODY_TOO_LARGE", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new PublicError("INVALID_BODY", 400);
  let bytes = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    bytes += part.value.byteLength;
    if (bytes > maxBytes) { await reader.cancel(); throw new PublicError("BODY_TOO_LARGE", 413); }
    chunks.push(part.value);
  }
  let value: unknown;
  try { value = JSON.parse(new TextDecoder().decode(Buffer.concat(chunks))); }
  catch { throw new PublicError("INVALID_JSON", 400); }
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new PublicError("INVALID_INPUT", 400);
  return parsed.data;
}

export function publicErrorResponse(error: unknown, route: string, requestId: string, startedAt: number): Response {
  const known = error instanceof PublicError ? error : null;
  const code = known?.code ?? "INTERNAL_ERROR";
  logEvent({ requestId, route, code, durationMs: performance.now() - startedAt });
  const message = known?.status === 400 ? "Entrada inválida." : known?.status === 401 ? "Entre novamente para continuar." : known?.status === 404 ? "Recurso não encontrado." : known?.status === 409 ? "Ação incompatível com o estado atual." : known?.status === 429 ? "Tente novamente mais tarde." : "Não foi possível concluir a ação.";
  return Response.json({ code, message, requestId }, { status: known?.status ?? 500, headers: { "Cache-Control": "no-store" } });
}

export const emptyObject = z.strictObject({});
