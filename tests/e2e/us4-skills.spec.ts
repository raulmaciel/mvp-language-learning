import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

test("leitura, escuta e fala registram prática com alternativa ao microfone", async ({ page, request }) => {
  if (!process.env.DATABASE_URL && process.env.CI !== "true") process.loadEnvFile(".env.local");
  const email = `skills-${randomUUID()}@example.test`, password = "Skills!Password123";
  const readingId = randomUUID(), audioId = randomUUID();
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const signup = await request.post("/api/auth/sign-up/email", { headers: { origin: "http://localhost:3000" }, data: { name: "Skills", email, password } });
    expect(signup.ok()).toBeTruthy();
    await pool.query("UPDATE auth_user SET email_verified=true WHERE email=$1", [email]);
    await pool.query("INSERT INTO material(id,kind,title,description,body,estimated_minutes,level,topics,source_name,access_conditions,license,rights_evidence_ref,rights_reviewed_at,available,published_at) VALUES($1,'short_text','Test reading','Fictional','A short text.',5,'beginner','[]','Test','Open','Test license','test-rights',now(),true,now())", [readingId]);
    await pool.query("INSERT INTO material(id,kind,title,description,url,transcript,estimated_minutes,level,topics,source_name,access_conditions,license,rights_evidence_ref,rights_reviewed_at,supports_shadowing,available,published_at) VALUES($1,'audio','Test audio','Fictional','https://example.com/test.mp3','Short transcript',5,'beginner','[]','Test','Open','Test license','test-rights',now(),true,true,now())", [audioId]);
    await page.addInitScript(() => { if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => { throw new Error("denied"); }; });
    await page.goto("/login"); await page.getByLabel("Email").fill(email); await page.getByLabel("Senha").fill(password);
    await page.getByRole("button", { name: "Entrar" }).click(); await expect(page).toHaveURL(/\/profile/);
    await page.goto("/practice/reading");
    await page.getByLabel("Escolher material").selectOption({ label: "Test reading" });
    await expect(page.getByText("A short text.")).toBeVisible();
    await page.getByRole("button", { name: "Começar prática" }).click();
    await page.getByRole("button", { name: "Terminei a leitura" }).click();
    await expect(page.getByText("Qual é a ideia principal?")).toBeVisible();
    await page.getByLabel("Expressão").fill("sunshine"); await page.getByLabel("Significado").fill("luz do sol");
    await page.getByRole("button", { name: "Salvar item" }).click();
    await expect(page.getByRole("status")).toContainText("Item salvo para revisão");
    await page.getByRole("button", { name: "Concluir prática" }).click();
    await expect(page.getByRole("status")).toContainText("Prática registrada");
    await page.goto("/practice/listening");
    await page.getByLabel("Escolher material").selectOption({ label: "Test audio" });
    await expect(page.locator("audio[controls]")).toBeVisible();
    await page.getByRole("button", { name: "Começar prática" }).click();
    await expect(page.getByText("Ouça novamente quantas vezes quiser")).toBeVisible();
    await page.getByRole("button", { name: "Concluir prática" }).click();
    await page.goto("/practice/speaking");
    await page.getByLabel("Escolher material").selectOption({ label: "Test audio" });
    await page.getByRole("button", { name: "Começar prática" }).click();
    await expect(page.getByText("Sugestões opcionais: sunshine")).toBeVisible();
    await page.getByRole("button", { name: "Gravar minha voz neste dispositivo" }).click();
    await expect(page.getByRole("status")).toContainText("Microfone indisponível");
    await page.getByRole("button", { name: "Concluir prática" }).click();
    await expect(page.getByRole("status")).toContainText("Prática registrada");
  } finally {
    await pool.query("DELETE FROM auth_user WHERE email=$1", [email]);
    await pool.query("DELETE FROM material WHERE id = ANY($1)", [[readingId, audioId]]);
    await pool.end();
  }
});
