import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

test("painel móvel permite ajustar janela e metas e mostra sessões sem punição", async ({ page, request }) => {
  if (!process.env.DATABASE_URL && process.env.CI !== "true") process.loadEnvFile(".env.local");
  const email = `progress-${randomUUID()}@example.test`, password = "Progress!Password123";
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const signup = await request.post("/api/auth/sign-up/email", { headers: { origin: "http://localhost:3000" }, data: { name: "Progress", email, password } });
    expect(signup.ok(), `${signup.status()}: ${await signup.text()}`).toBeTruthy();
    await pool.query("UPDATE auth_user SET email_verified=true WHERE email=$1", [email]);
    await page.goto("/login"); await page.getByLabel("Email").fill(email); await page.getByLabel("Senha").fill(password);
    await page.getByRole("button", { name: "Entrar" }).click(); await expect(page).toHaveURL(/\/profile/);
    await page.getByLabel("Objetivo").fill("Estudar com calma");
    await page.getByLabel("Interesses").fill("música");
    await page.getByRole("button", { name: "Salvar perfil" }).click();
    await expect(page.getByText("Perfil salvo")).toBeVisible();
    await page.getByLabel("Nome da janela").fill("Pausa");
    await page.getByLabel("Duração em minutos", { exact: true }).last().fill("5");
    await page.getByRole("button", { name: "Adicionar janela" }).click();
    await expect(page.getByRole("button", { name: "Atualizar janela" })).toBeVisible();
    await page.getByLabel("Duração em minutos", { exact: true }).last().fill("10");
    await page.getByRole("button", { name: "Atualizar janela" }).click();
    await expect(page.getByText("Janela atualizada")).toBeVisible();
    await page.getByRole("link", { name: "Progresso" }).click();
    await expect(page.getByText("Ainda não há tempo registrado neste período.")).toBeVisible();
    await page.getByLabel("Minutos por semana").fill("90");
    await page.getByLabel("Sessões por semana").fill("3");
    await page.getByRole("button", { name: "Salvar metas" }).click();
    await expect(page.getByRole("status")).toContainText("Metas atualizadas");
    await expect(page.getByLabel("Minutos por semana")).toHaveValue("90");
    await expect(page.getByLabel("Sessões por semana")).toHaveValue("3");
    await page.getByRole("link", { name: "Estudar" }).click();
    await page.getByRole("button", { name: "Sugerir atividade" }).click();
    await page.getByRole("button", { name: "Começar escrita" }).first().click();
    await page.waitForTimeout(1100);
    await page.getByRole("button", { name: "Concluir" }).click();
    await page.getByRole("link", { name: "Progresso" }).click();
    await expect(page.getByText("Atividades concluídas: 1")).toBeVisible();
    await expect(page.getByLabel("Minutos por semana")).toHaveValue("90");
    await expect(page.getByText("Pausas fazem parte do aprendizado.")).toBeVisible();
  } finally { await pool.query("DELETE FROM auth_user WHERE email=$1", [email]); await pool.end(); }
});
