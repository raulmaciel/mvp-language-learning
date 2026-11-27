import { expect, test } from "@playwright/test";

test("base page renders on a mobile viewport", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Aprendizado de idiomas" })).toBeVisible();
});
