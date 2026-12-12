import { expect, test } from "@playwright/test";

test("user can create, edit, persist, and delete a delivery block", async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());

  const email = `blocks-${Date.now()}@example.test`;
  const registerRes = await page.request.post("/api/auth/register", {
    data: {
      firstName: "Block",
      lastName: "Tester",
      email,
      password: "Password1",
      confirmPassword: "Password1",
    },
  });
  expect(registerRes.ok()).toBeTruthy();

  await page.goto("/blocks/new");
  await page.locator('input[name="date"]').fill("2026-10-08");
  await page.locator('input[name="startOdometer"]').fill("41250");
  await page.locator('input[name="endOdometer"]').fill("41318");
  await page.locator('input[name="earnings"]').fill("92.50");
  await page.locator('[name="routeNotes"]').fill("Evening route");

  const [createRes] = await Promise.all([
    page.waitForResponse((res) =>
      res.url().includes("/api/blocks") && res.request().method() === "POST"
    ),
    page.locator('button[type="submit"]').click(),
  ]);
  expect(createRes.status()).toBe(201);

  await expect(page).toHaveURL(/\/dashboard/);
  const blockLink = page.locator(
    'a[href^="/blocks/"]:not([href="/blocks/new"])',
  ).first();
  await expect(blockLink).toBeVisible();
  await blockLink.click();
  await expect(page).toHaveURL(/\/blocks\/[^/]+$/);

  const editButton = page.getByRole("button", { name: /edit/i }).first();
  const openedEdit = await editButton
    .waitFor({ state: "visible", timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  if (openedEdit) {
    await editButton.click();
  }

  const notesField = page.locator('[name="routeNotes"]');
  await expect(notesField).toBeVisible();
  await notesField.fill("Updated evening route");

  const [updateRes] = await Promise.all([
    page.waitForResponse((res) =>
      res.url().includes("/api/blocks/") && res.request().method() === "PUT"
    ),
    page.getByRole("button", { name: /save|update/i }).click(),
  ]);
  expect(updateRes.ok()).toBeTruthy();

  await page.reload();
  await expect(page.getByText("Updated evening route")).toBeVisible();

  const deletePromise = page.waitForResponse((res) =>
    res.url().includes("/api/blocks/") && res.request().method() === "DELETE"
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

  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.locator('a[href^="/blocks/"]:not([href="/blocks/new"])'))
    .toHaveCount(0);
});
