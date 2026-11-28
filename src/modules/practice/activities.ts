export type PracticeMaterial = { kind: string; estimatedMinutes: number; supportsShadowing: boolean };

export function compatibleMaterial(material: PracticeMaterial, skill: "reading" | "listening" | "speaking" | "writing"): boolean {
  if (skill === "speaking") return material.supportsShadowing && (material.kind === "audio" || material.kind === "video");
  if (skill === "reading") return material.kind === "short_text" || material.kind === "external";
  if (skill === "listening") return ["audio", "video", "external"].includes(material.kind);
  return false;
}

export function readingQuestions(minutesRemaining: number): string[] {
  return minutesRemaining >= 2 ? ["Qual é a ideia principal?", "Que palavra nova você encontrou?"] : [];
}
