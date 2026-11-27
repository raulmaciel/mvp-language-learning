import type { Capabilities } from "@/modules/profile/service";

export type SuggestedMaterial = { id: string; kind: "short_text" | "audio" | "video" | "external"; level: string; topics: string[]; estimatedMinutes: number };
export type Suggestion = { activityKind: "reading" | "listening" | "speaking" | "writing" | "review"; skill: "reading" | "listening" | "speaking" | "writing"; estimatedMinutes: number; reason: string; instructions?: string; materialId?: string };

const silent: Capabilities = { canListen: false, canSpeak: false, canRead: true, canWrite: true };

export function suggestActivities(input: {
  profile: { level: string; interests: string[] };
  durationMinutes: number;
  capabilities?: Capabilities;
  materials: SuggestedMaterial[];
  dueReviewCount: number;
}): Suggestion[] {
  const capabilities = input.capabilities ?? silent;
  const choices: Array<Suggestion & { priority: number }> = [];
  if (input.dueReviewCount > 0 && capabilities.canRead && input.durationMinutes >= 3) {
    choices.push({ activityKind: "review", skill: "reading", estimatedMinutes: Math.min(input.durationMinutes, 5), reason: "Há itens prontos para revisão.", priority: 100 });
  }
  for (const material of input.materials) {
    if (material.level !== input.profile.level || material.estimatedMinutes > input.durationMinutes || material.estimatedMinutes < 1) continue;
    const listening = material.kind === "audio" || material.kind === "video";
    if (listening && !capabilities.canListen) continue;
    if (!listening && !capabilities.canRead) continue;
    const matchesInterest = material.topics.some((topic) => input.profile.interests.includes(topic));
    choices.push({ activityKind: listening ? "listening" : "reading", skill: listening ? "listening" : "reading", estimatedMinutes: material.estimatedMinutes, reason: matchesInterest ? "Combina com seus interesses." : "Cabe no tempo disponível.", materialId: material.id, priority: matchesInterest ? 70 : 40 });
  }
  if (capabilities.canWrite) {
    const interest = input.profile.interests[0] ?? "seu dia";
    choices.push({ activityKind: "writing", skill: "writing", estimatedMinutes: Math.min(input.durationMinutes, 5), reason: "Exercício curto disponível sem catálogo.", instructions: `Escreva duas frases em inglês sobre ${interest}. Use palavras que já conhece; você poderá rever o texto depois.`, priority: 60 });
  }
  return choices.sort((a, b) => b.priority - a.priority || a.skill.localeCompare(b.skill) || (a.materialId ?? "").localeCompare(b.materialId ?? ""))
    .map((choice) => ({ activityKind: choice.activityKind, skill: choice.skill, estimatedMinutes: choice.estimatedMinutes, reason: choice.reason, ...(choice.instructions ? { instructions: choice.instructions } : {}), ...(choice.materialId ? { materialId: choice.materialId } : {}) }));
}
