import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

test("cria cartão, responde e consulta histórico móvel e revisão manual", async ({ page, request }) => {
  if (!process.env.DATABASE_URL && process.env.CI !== "true") process.loadEnvFile(".env.local");
  const email = `review-${randomUUID()}@example.test`;
  const password = "Review!Password123";
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const signup = await request.post("/api/auth/sign-up/email", { headers: { origin: "http://localhost:3000" }, data: { name: "Revisão", email, password } });
    expect(signup.ok(), `${signup.status()}: ${await signup.text()}`).toBeTruthy();
    await pool.query("UPDATE auth_user SET email_verified=true WHERE email=$1", [email]);
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Senha").fill(password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/profile/);
    await page.goto("/items");
    await page.getByLabel("Expressão").fill("review phrase");
    await page.getByLabel("Significado").fill("frase de revisão");
    await page.getByRole("button", { name: "Salvar item" }).click();
    await expect(page.getByText("Item salvo", { exact: true })).toBeVisible();
    await page.goto("/reviews");
    await page.getByLabel("Item salvo").selectOption({ label: "review phrase" });
    await page.getByRole("button", { name: "Criar cartão" }).click();
    await expect(page.getByRole("heading", { name: "review phrase" })).toBeVisible();
    await page.getByRole("button", { name: "Mostrar resposta" }).click();
    await expect(page.getByText("Resposta: frase de revisão")).toBeVisible();
    await page.getByRole("button", { name: "Bom" }).click();
    await expect(page.getByRole("status")).toContainText("Próxima revisão:");
    await expect(page.getByText("Vencimento anterior:")).toBeVisible();
    await page.getByLabel("Revisão manual").check();
    await page.getByRole("button", { name: "Mostrar resposta" }).click();
    await page.getByRole("button", { name: "Novamente" }).click();
    await expect(page.getByText("Manual · again")).toBeVisible();
  } finally { await pool.end(); }
});
