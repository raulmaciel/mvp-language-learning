import { expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { buildCatalogFixtures } from "@/db/seeds/catalog-fixtures";
import { compatibleMaterial } from "@/modules/practice/activities";

it("offers basic reading, listening, speaking and writing in every target level", async () => {
  if (!process.env.DATABASE_URL) process.loadEnvFile(".env.local");
  const { writingInput } = await import("@/modules/practice/writing");
  const fixture = buildCatalogFixtures();
  for (const level of ["beginner", "elementary", "intermediate", "advanced"] as const) {
    const materials = fixture.materials.filter((item) => item.level === level);
    for (const skill of ["reading", "listening", "speaking"] as const) {
      expect(materials.some((item) => compatibleMaterial(item, skill)), `${level} ${skill}`).toBe(true);
    }
    expect(writingInput.safeParse({ body: "I wrote independently.", topic: level }).success, `${level} writing`).toBe(true);
  }
});

it("completes and records all four skills at each level with test-only materials", async () => {
  if (!process.env.DATABASE_URL) process.loadEnvFile(".env.local");
  const { pool } = await import("@/db/client");
  const { startSession, updateSession } = await import("@/modules/study/sessions");
  const userId = randomUUID();
  const materialIds: string[] = [];
  try {
    await pool.query("INSERT INTO auth_user(id,name,email) VALUES($1,'Level drill',$2)", [userId, `${userId}@example.test`]);
    for (const level of ["beginner", "elementary", "intermediate", "advanced"] as const) {
      const textId = randomUUID(), audioId = randomUUID();
      materialIds.push(textId, audioId);
      await pool.query(`INSERT INTO material(id,kind,title,body,estimated_minutes,level,source_name,access_conditions,license,rights_evidence_ref,rights_reviewed_at,available,published_at)
        VALUES($1,'short_text',$2,'Fictitious test text',5,$3,'Test fixture','Tests only','Test-only','fixture:generated',now(),true,now())`,
        [textId, `${level} test reading`, level]);
      await pool.query(`INSERT INTO material(id,kind,title,url,estimated_minutes,level,source_name,access_conditions,license,rights_evidence_ref,rights_reviewed_at,supports_shadowing,available,published_at)
        VALUES($1,'audio',$2,'https://example.com/fixture.mp3',5,$3,'Test fixture','Tests only','Test-only','fixture:generated',now(),true,true,now())`,
        [audioId, `${level} test listening`, level]);
      for (const skill of ["reading", "listening", "speaking", "writing"] as const) {
        const materialId = skill === "reading" ? textId : skill === "writing" ? undefined : audioId;
        const started = await startSession(userId, { activityKind: skill, skill, estimatedMinutes: 5, ...(materialId ? { materialId } : {}) });
        const completed = await updateSession(userId, started.id, { state: "completed", actualSeconds: 60 });
        expect(completed).toMatchObject({ state: "completed", skill, estimatedMinutes: 5, actualSeconds: 60 });
      }
    }
    const stored = await pool.query<{ skill: string; total: number }>(
      "SELECT skill,count(*)::int total FROM study_session WHERE user_id=$1 AND state='completed' GROUP BY skill ORDER BY skill", [userId]);
    expect(stored.rows).toEqual([
      { skill: "listening", total: 4 }, { skill: "reading", total: 4 },
      { skill: "speaking", total: 4 }, { skill: "writing", total: 4 },
    ]);
  } finally {
    await pool.query("DELETE FROM auth_user WHERE id=$1", [userId]);
    await pool.query("DELETE FROM material WHERE id = ANY($1)", [materialIds]);
  }
});
