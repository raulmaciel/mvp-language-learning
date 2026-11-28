import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

test("perfil móvel, exercício inicial, interrupção e retomada", async ({ page, request }) => {
  if (!process.env.DATABASE_URL && process.env.CI !== "true") process.loadEnvFile(".env.local");
  const email = `us1-${randomUUID()}@example.test`;
  const password = "FirstSession!Password123";
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const signup = await request.post("/api/auth/sign-up/email", { headers: { origin: "http://localhost:3000" }, data: { name: "Estudante", email, password } });
    expect(signup.ok(), `${signup.status()}: ${await signup.text()}`).toBeTruthy();
    await pool.query("UPDATE auth_user SET email_verified=true WHERE email=$1", [email]);

    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Senha").fill(password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/profile/);
    await page.getByLabel("Objetivo").fill("Praticar inglês diariamente");
    await page.getByLabel("Interesses").fill("música");
    await page.getByRole("button", { name: "Salvar perfil" }).click();
    await expect(page.getByText("Perfil salvo")).toBeVisible();
    await page.getByRole("link", { name: "Estudar" }).click();
    await page.getByLabel("Minutos disponíveis").fill("5");
    await page.getByRole("button", { name: "Sugerir atividade" }).click();
    await expect(page.getByText(/Escreva duas frases em inglês sobre música/)).toBeVisible();
    await page.locator("section").filter({ hasText: /Escreva duas frases em inglês sobre música/ }).getByRole("button", { name: "Começar escrita" }).click();
    await page.getByRole("button", { name: "Interromper" }).click();
    await expect(page.getByRole("status").getByText("Sessão interrompida")).toBeVisible();
    await page.getByRole("button", { name: "Retomar" }).click();
    await expect(page.getByRole("status").getByText("Sessão em andamento")).toBeVisible();
    await page.getByRole("button", { name: "Concluir" }).click();
    await expect(page.getByRole("status").getByText("Sessão concluída")).toBeVisible();
  } finally {
    await pool.query("DELETE FROM auth_user WHERE email=$1", [email]);
    await pool.end();
  }
});
