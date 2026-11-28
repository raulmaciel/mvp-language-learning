import { z } from "zod";

export const explanationInput = z.strictObject({ kind: z.enum(["word", "chunk", "grammar"]), text: z.string().trim().min(1).max(500), context: z.string().max(1000).optional() });
export const feedbackInput = z.strictObject({ writingVersionId: z.uuid() });
export const explanationOutput = z.strictObject({ explanation: z.string().trim().min(1).max(3000), uncertain: z.boolean(), uncertaintyNote: z.string().max(500).nullable() });
export const feedbackOutput = z.strictObject({ suggestions: z.array(z.strictObject({ excerpt: z.string().max(500), suggestion: z.string().min(1).max(1000), reason: z.string().min(1).max(1000) })).max(8), uncertain: z.boolean() });
export type ExplanationInput = z.infer<typeof explanationInput>;
export type ExplanationOutput = z.infer<typeof explanationOutput>;
export type FeedbackOutput = z.infer<typeof feedbackOutput>;
export type AIResult<T> = { value: T; inputTokens: number; outputTokens: number };
export interface AIProvider {
  explain(input: ExplanationInput): Promise<AIResult<ExplanationOutput>>;
  feedback(body: string): Promise<AIResult<FeedbackOutput>>;
}
