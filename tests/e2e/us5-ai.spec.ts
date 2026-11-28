import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

test("ajuda opcional mostra explicação, sugestão editável e continuidade sem IA", async ({ page, request }) => {
  if (!process.env.DATABASE_URL && process.env.CI !== "true") process.loadEnvFile(".env.local");
  const email = `ai-ui-${randomUUID()}@example.test`, password = "Optional!Password123";
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const signup = await request.post("/api/auth/sign-up/email", { headers: { origin: "http://localhost:3000" }, data: { name: "AI UI", email, password } });
    expect(signup.ok()).toBeTruthy();
    await pool.query("UPDATE auth_user SET email_verified=true WHERE email=$1", [email]);
    await page.route("**/api/v1/me/ai/quota", async (route) => route.fulfill({ json: { dailyLimit: 10, usedToday: 0, remainingToday: 10, nextResetAt: new Date(Date.now() + 86_400_000).toISOString(), availability: "available" } }));
    await page.route("**/api/v1/me/ai/explanations", async (route) => route.fulfill({ json: { explanation: "A greeting.", uncertain: true, uncertaintyNote: "Depends on context." } }));
    await page.route("**/api/v1/me/ai/writing-feedback", async (route) => route.fulfill({ json: { suggestions: [{ excerpt: "I goes", suggestion: "I go", reason: "Present tense" }], uncertain: false } }));
    await page.goto("/login"); await page.getByLabel("Email").fill(email); await page.getByLabel("Senha").fill(password);
    await page.getByRole("button", { name: "Entrar" }).click(); await expect(page).toHaveURL(/\/profile/);
    await page.goto("/practice/writing");
    await page.getByLabel("Seu texto").fill("I goes to school.");
    await page.getByRole("button", { name: "Salvar versão" }).click();
    await expect(page.getByText("Versão 1")).toBeVisible();
    await page.getByLabel("Sua dúvida").fill("go");
    await page.getByRole("button", { name: "Pedir explicação" }).click();
    await expect(page.getByText("A greeting.")).toBeVisible();
    await expect(page.getByText("Há incerteza:")).toBeVisible();
    await page.getByRole("button", { name: "Pedir sugestões para esta versão" }).click();
    await expect(page.getByText("Sugestão: I go")).toBeVisible();
    await page.getByRole("button", { name: "Adicionar ao rascunho" }).click();
    await expect(page.getByLabel("Seu texto")).toHaveValue(/I go/);
    await page.unroute("**/api/v1/me/ai/explanations");
    await page.getByRole("button", { name: "Pedir explicação" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Continue sua prática sem IA" })).toBeVisible();
    await expect(page.getByLabel("Seu texto")).toHaveValue(/I go/);
  } finally { await pool.query("DELETE FROM auth_user WHERE email=$1", [email]); await pool.end(); }
});
