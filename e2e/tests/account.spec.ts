import { expect, test } from "@playwright/test";

test("user can update profile, change password, and delete account", async ({ page }) => {
  const email = `account-${Date.now()}@example.test`;
  const initialPassword = "Password1";
  const updatedPassword = "Password2";

  const registerRes = await page.request.post("/api/auth/register", {
    data: {
      firstName: "Initial",
      lastName: "Driver",
      email,
      password: initialPassword,
      confirmPassword: initialPassword,
    },
  });
  expect(registerRes.ok()).toBeTruthy();

  await page.goto("/account");
  await page.locator('input[name="firstName"]').fill("Updated");
  await Promise.all([
    page.waitForResponse((res) =>
      res.url().includes("/api/user/profile") &&
      res.request().method() === "PUT"
    ),
    page.getByRole("button", { name: /save|update/i }).click(),
  ]);
  await page.reload();
  await expect(page.locator('input[name="firstName"]')).toHaveValue("Updated");

  await page.goto("/account/password");
  await page.locator('input[name="currentPassword"]').fill(initialPassword);
  await page.locator('input[name="newPassword"]').fill(updatedPassword);
  await page.locator('input[name="confirmPassword"]').fill(updatedPassword);
  const [passwordRes] = await Promise.all([
    page.waitForResponse((res) =>
      res.url().includes("/api/user/password") &&
      res.request().method() === "PUT"
    ),
    page.locator('button[type="submit"]').click(),
  ]);
  expect(passwordRes.ok()).toBeTruthy();

  await page.request.post("/api/auth/logout");
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(updatedPassword);
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.goto("/account/delete");
  await page.locator('input[name="currentPassword"]').fill(updatedPassword);
  await page.locator('input[name="confirmation"]').fill("DELETE");
  const [deleteRes] = await Promise.all([
    page.waitForResponse((res) =>
      res.url().includes("/api/user/account") &&
      res.request().method() === "DELETE"
    ),
    page.getByRole("button", { name: /delete/i }).click(),
  ]);
  expect(deleteRes.ok()).toBeTruthy();

  const failedLogin = await page.request.post("/api/auth/login", {
    data: { email, password: updatedPassword },
  });
  expect(failedLogin.ok()).toBeFalsy();
});
