import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

test.use({ viewport: { width: 375, height: 812 } });

test("navegação móvel, teclado, transcrição e falha de prática", async ({ page, request }) => {
  if (!process.env.DATABASE_URL && process.env.CI !== "true") process.loadEnvFile(".env.local");
  const email = `accessibility-${randomUUID()}@example.test`, password = "Accessible!123";
  const materialId = randomUUID();
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    expect((await request.post("/api/auth/sign-up/email", { headers: { origin: "http://localhost:3000" }, data: { name: "Accessible", email, password } })).ok()).toBeTruthy();
    await pool.query("UPDATE auth_user SET email_verified=true WHERE email=$1", [email]);
    await pool.query("INSERT INTO material(id,kind,title,description,url,transcript,estimated_minutes,level,topics,source_name,access_conditions,license,rights_evidence_ref,rights_reviewed_at,available,published_at) VALUES($1,'audio','Áudio de teste','Fictício','https://example.com/test.mp3','Transcrição acessível',5,'beginner','[]','Teste','Livre','Apenas teste','fixture:rights',now(),true,now())", [materialId]);
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Senha").fill(password);
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page).toHaveURL(/\/profile/);
    await page.goto("/practice/listening");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Ir para o conteúdo" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.getByRole("navigation", { name: "Navegação principal" })).toBeVisible();
    const contrast = await page.evaluate(() => {
      const button = document.querySelector("button")!;
      const rgb = (value: string) => value.match(/\d+/g)!.slice(0, 3).map(Number).map((part) => { const c = part / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
      const luminance = (value: string) => { const [r, g, b] = rgb(value); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const style = getComputedStyle(button);
      const a = luminance(style.color), b = luminance(style.backgroundColor);
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
    await page.getByLabel("Escolher material").selectOption({ label: "Áudio de teste" });
    await expect(page.getByLabel("Ouvir material de referência")).toBeVisible();
    await page.getByText("Transcrição do material").click();
    await expect(page.getByText("Transcrição acessível")).toBeVisible();
    await expect(page.getByLabel("Duração prevista em minutos")).toBeVisible();
    await page.route("**/api/v1/me/sessions", (route) => route.fulfill({ status: 503, contentType: "application/json", body: '{"code":"TEST_ERROR"}' }));
    await page.getByRole("button", { name: "Começar prática" }).click();
    await expect(page.getByRole("status")).toContainText("Não foi possível iniciar");
  } finally {
    await pool.query("DELETE FROM auth_user WHERE email=$1", [email]);
    await pool.query("DELETE FROM material WHERE id=$1", [materialId]);
    await pool.end();
  }
});
