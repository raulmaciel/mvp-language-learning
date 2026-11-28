import { describe, expect, it, vi } from "vitest";
import { OpenAIProvider } from "@/modules/ai/providers/openai";

describe("OpenAI adapter", () => {
  it("sends minimized non-stored input and validates structured output", async () => {
    const fetcher = vi.fn(async (_url: string, options: RequestInit) => {
      const sent = JSON.parse(String(options.body));
      expect(sent).toMatchObject({ store: false, max_output_tokens: 600, text: { format: { type: "json_schema", strict: true } } });
      expect(options.headers).toMatchObject({ authorization: "Bearer local-test-key" });
      return Response.json({ status: "completed", output: [{ content: [{ type: "output_text", text: JSON.stringify({ explanation: "A greeting.", uncertain: false, uncertaintyNote: null }) }] }], usage: { input_tokens: 15, output_tokens: 20 } });
    });
    const provider = new OpenAIProvider("local-test-key", "test-model", fetcher as typeof fetch);
    expect((await provider.explain({ kind: "word", text: "hello" })).value.explanation).toBe("A greeting.");
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it("returns only a safe error on timeout or invalid output", async () => {
    const timedOut = new OpenAIProvider("secret-key", "test-model", (async () => { throw new DOMException("timeout with private text", "TimeoutError"); }) as typeof fetch);
    await expect(timedOut.explain({ kind: "word", text: "private text" })).rejects.toMatchObject({ code: "AI_UNAVAILABLE", status: 503 });
    const invalid = new OpenAIProvider("secret-key", "test-model", (async () => Response.json({ status: "completed", output: [{ content: [{ type: "output_text", text: "{}" }] }], usage: { input_tokens: 1, output_tokens: 1 } })) as typeof fetch);
    await expect(invalid.explain({ kind: "word", text: "hello" })).rejects.toMatchObject({ code: "AI_UNAVAILABLE", status: 503 });
  });
});
