import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

test("escrita móvel preserva rascunho em falha e mantém versões", async ({ page, request }) => {
  if (!process.env.DATABASE_URL && process.env.CI !== "true") process.loadEnvFile(".env.local");
  const email = `writing-${randomUUID()}@example.test`, password = "Writing!Password123";
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const signup = await request.post("/api/auth/sign-up/email", { headers: { origin: "http://localhost:3000" }, data: { name: "Writer", email, password } });
    expect(signup.ok()).toBeTruthy();
    await pool.query("UPDATE auth_user SET email_verified=true WHERE email=$1", [email]);
    await page.goto("/login"); await page.getByLabel("Email").fill(email); await page.getByLabel("Senha").fill(password);
    await page.getByRole("button", { name: "Entrar" }).click(); await expect(page).toHaveURL(/\/profile/);
    await page.goto("/items");
    await page.getByLabel("Expressão").fill("sunshine"); await page.getByLabel("Significado").fill("luz do sol");
    await page.getByRole("button", { name: "Salvar item" }).click();
    await expect(page.getByRole("status")).toContainText("Item salvo");
    await page.goto("/practice/writing");
    await expect(page.getByText("sunshine")).toBeVisible();
    await page.getByLabel("Desafio opcional").fill("Write about your day");
    await page.getByLabel("Seu texto").fill("Today was sunny.");
    await page.route("**/api/v1/me/writings", async (route) => { if (route.request().method() === "POST") { await route.abort(); await page.unroute("**/api/v1/me/writings"); } else await route.continue(); });
    await page.getByRole("button", { name: "Salvar versão" }).click();
    await expect(page.getByRole("status")).toContainText("Falha de rede");
    await expect(page.getByLabel("Seu texto")).toHaveValue("Today was sunny.");
    await page.getByRole("button", { name: "Salvar versão" }).click();
    await expect(page.getByRole("status")).toContainText("Versão salva");
    await page.getByLabel("Seu texto").fill("Today was sunny and warm.");
    await page.getByRole("button", { name: "Salvar versão" }).click();
    await expect(page.getByText("Versão 2")).toBeVisible();
    await expect(page.getByText("Today was sunny.", { exact: true })).toBeVisible();
  } finally { await pool.end(); }
});
