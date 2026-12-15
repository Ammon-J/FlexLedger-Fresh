// e2e/tests/export.spec.ts
import { expect, test } from "@playwright/test";

test("authenticated user can download a year-scoped tax CSV", async ({ page }) => {
  const unauthResponse = await page.request.get("/api/export?year=2026");
  expect(unauthResponse.status()).toBe(401);

  const email = `export-e2e-${Date.now()}@example.test`;
  const registerRes = await page.request.post("/api/auth/register", {
    data: {
      firstName: "Export",
      lastName: "Tester",
      email,
      password: "Password1",
      confirmPassword: "Password1",
    },
  });
  expect(registerRes.ok()).toBeTruthy();

  await page.goto("/dashboard");

  const exportLink = page.locator('a[href="/api/export?year=2026"]');
  await expect(exportLink).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    exportLink.click(),
  ]);
  expect(download.suggestedFilename()).toBe("flexledger-tax-2026.csv");

  const response = await page.request.get("/api/export?year=2026");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/csv");
  expect(response.headers()["content-disposition"]).toContain("attachment");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");

  const csv = await response.text();
  expect(csv).toContain("Record Type,Date");

  const invalidYearResponse = await page.request.get("/api/export?year=26");
  expect(invalidYearResponse.status()).toBe(400);
});