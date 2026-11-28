import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

test("material externo e item com dois contextos em tela móvel", async ({ page, request }) => {
  if (!process.env.DATABASE_URL && process.env.CI !== "true") process.loadEnvFile(".env.local");
  const email = `us2-${randomUUID()}@example.test`;
  const password = "Content!Password123";
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const signup = await request.post("/api/auth/sign-up/email", { headers: { origin: "http://localhost:3000" }, data: { name: "Conteúdo", email, password } });
    expect(signup.ok(), `${signup.status()}: ${await signup.text()}`).toBeTruthy();
    await pool.query("UPDATE auth_user SET email_verified=true WHERE email=$1", [email]);
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Senha").fill(password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/profile/);
    await page.goto("/content");
    for (const title of ["Fonte A", "Fonte B"]) {
      await page.getByLabel("Título externo").fill(title);
      await page.getByLabel("URL externa").fill(`https://example.com/${title === "Fonte A" ? "a" : "b"}`);
      await page.getByRole("button", { name: "Registrar material" }).click();
      await expect(page.getByText(title, { exact: true })).toBeVisible();
    }
    await page.getByRole("link", { name: "Itens" }).click();
    await page.getByLabel("Expressão").fill("Hello world");
    await page.getByLabel("Significado").fill("olá");
    await page.getByLabel("Material de origem").selectOption({ label: "Fonte A" });
    await page.getByLabel("Trecho de contexto").fill("Hello world in A");
    await page.getByRole("button", { name: "Salvar item" }).click();
    await expect(page.getByText("1 contexto", { exact: true })).toBeVisible();
    await page.getByLabel("Material de origem").selectOption({ label: "Fonte B" });
    await page.getByLabel("Trecho de contexto").fill("Hello world in B");
    await page.getByRole("button", { name: "Salvar item" }).click();
    await expect(page.getByText("2 contextos", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Ver contextos" }).click();
    await expect(page.getByText("Hello world in A")).toBeVisible();
    await expect(page.getByText("Hello world in B")).toBeVisible();
    await page.getByRole("button", { name: "Marcar conhecido" }).click();
    await expect(page.getByText("Conhecido", { exact: true })).toBeVisible();
    await page.getByLabel("Corrigir significado").fill("oi");
    await page.getByRole("button", { name: "Salvar correção" }).click();
    await expect(page.getByText("oi", { exact: true })).toBeVisible();
    await page.getByLabel("Nome da lista").fill("Revisar");
    await page.getByRole("button", { name: "Criar lista" }).click();
    await page.getByRole("button", { name: "Incluir nesta lista" }).click();
    await expect(page.getByText("Item incluído na lista")).toBeVisible();
    await page.getByRole("button", { name: "Excluir item" }).click();
    await expect(page.getByText("Item excluído")).toBeVisible();
  } finally {
    await pool.query("DELETE FROM auth_user WHERE email=$1", [email]);
    await pool.end();
  }
});
