import { expect, test } from "@playwright/test";

test("user can sign up, log out, lose session access, and log back in", async ({ page }) => {
  const email = `auth-${Date.now()}@example.test`;
  const password = "Password1";

  await page.goto("/signup");
  await expect(page.getByRole("link", { name: "Back to login" }))
    .toHaveAttribute("href", "/login");
  await page.locator('input[name="firstName"]').fill("Test");
  await page.locator('input[name="lastName"]').fill("Driver");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('input[name="confirmPassword"]').fill(password);
  await page.locator('button[type="submit"]').click();

  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/account");
  await expect(page.locator(".account-back"))
    .toHaveAttribute("href", "/dashboard");

  const meBeforeLogout = await page.request.get("/api/auth/me");
  expect(meBeforeLogout.ok()).toBeTruthy();

  const logoutRes = await page.request.post("/api/auth/logout");
  expect(logoutRes.ok()).toBeTruthy();

  const meAfterLogout = await page.request.get("/api/auth/me");
  expect(meAfterLogout.status()).toBe(401);

  await page.goto("/login");
  await expect(page.getByRole("link", { name: "Back to home" }))
    .toHaveAttribute("href", "/");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/dashboard/);
});
