import { expect, test } from "@playwright/test";

test("user can create, edit, persist, and delete a maintenance expense", async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());

  const email = `expenses-${Date.now()}@example.test`;
  const registerRes = await page.request.post("/api/auth/register", {
    data: {
      firstName: "Expense",
      lastName: "Tester",
      email,
      password: "Password1",
      confirmPassword: "Password1",
    },
  });
  expect(registerRes.ok()).toBeTruthy();

  await page.goto("/expenses/new");
  await page.locator('input[name="date"]').fill("2026-10-08");
  await page.locator('input[name="type"]').fill("Oil change");
  await page.locator('input[name="cost"]').fill("49.99");
  await page.locator('[name="notes"]').fill("Synthetic oil and filter");

  const [createRes] = await Promise.all([
    page.waitForResponse((res) =>
      res.url().includes("/api/maintenance") &&
      res.request().method() === "POST"
    ),
    page.locator('button[type="submit"]').click(),
  ]);
  expect(createRes.status()).toBe(201);

  await expect(page).toHaveURL(/\/expenses$/);
  const expenseLink = page.locator(
    'a[href^="/expenses/"]:not([href="/expenses/new"])',
  ).first();
  await expect(expenseLink).toBeVisible();
  await expenseLink.click();
  await expect(page).toHaveURL(/\/expenses\/[^/]+$/);

  await expect(page.getByText("Oil change").first()).toBeVisible();
  const editButton = page.getByRole("button", { name: /edit/i }).first();
  const openedEdit = await editButton
    .waitFor({ state: "visible", timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  if (openedEdit) {
    await editButton.click();
  }

  await page.locator('input[name="cost"]').fill("54.25");
  const [updateRes] = await Promise.all([
    page.waitForResponse((res) =>
      res.url().includes("/api/maintenance/") &&
      res.request().method() === "PUT"
    ),
    page.getByRole("button", { name: /save|update/i }).click(),
  ]);
  expect(updateRes.ok()).toBeTruthy();

  await page.reload();
  await expect(page.getByText(/54\.25/)).toBeVisible();

  const deletePromise = page.waitForResponse((res) =>
    res.url().includes("/api/maintenance/") &&
    res.request().method() === "DELETE"
  );
  await page.getByRole("button", { name: /delete|remove/i }).first().click();

  const confirmDelete = page.getByRole("button", {
    name: /confirm|yes.*delete|delete/i,
  }).last();
  if (await confirmDelete.isVisible()) {
    await confirmDelete.click().catch(() => {});
  }
  const deleteRes = await deletePromise;
  expect(deleteRes.ok()).toBeTruthy();

  await expect(page).toHaveURL(/\/expenses$/);
  await expect(
    page.locator('a[href^="/expenses/"]:not([href="/expenses/new"])'),
  ).toHaveCount(0);
});
