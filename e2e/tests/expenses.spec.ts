import { expect, test } from "@playwright/test";

test("user can create a maintenance log offline and sync it once online", async ({ page }) => {
  const email = `offline-maintenance-${Date.now()}@example.test`;
  const registerRes = await page.request.post("/api/auth/register", {
    data: {
      firstName: "Offline",
      lastName: "Mechanic",
      email,
      password: "Password1",
      confirmPassword: "Password1",
    },
  });
  expect(registerRes.ok()).toBeTruthy();

  await page.goto("/dashboard");
  await page.evaluate(() =>
    (navigator as Navigator & {
      serviceWorker: { ready: Promise<unknown> };
    }).serviceWorker.ready
  );
  await page.reload();
  await page.waitForFunction(
    () =>
      Boolean(
        (navigator as Navigator & {
          serviceWorker: { controller: unknown };
        }).serviceWorker.controller,
      ),
    null,
    { timeout: 15_000 },
  );
  await page.goto("/blocks/new");
  await page.goto("/expenses");
  await page.goto("/expenses/new");
  await page.goto("/dashboard");
  await page.waitForFunction(
    async () => {
      const userId = localStorage.getItem("flexledger-user-id");
      if (
        !userId ||
        localStorage.getItem("flexledger-offline-pages-ready") !==
          `flexledger-v3:${userId}`
      ) return false;
      const cache = await caches.open("flexledger-v3");
      return Boolean(
        await cache.match("/blocks/new", { ignoreVary: true }) &&
          await cache.match("/expenses/new", { ignoreVary: true }),
      );
    },
    null,
    { timeout: 15_000 },
  );

  const meRes = await page.request.get("/api/auth/me");
  expect(meRes.ok()).toBeTruthy();
  const { user } = await meRes.json();
  expect(typeof user?.id).toBe("string");
  await page.evaluate((id: string) => {
    localStorage.setItem("flexledger-user-id", id);
    localStorage.setItem(
      "flexledger-offline-pages-ready",
      `flexledger-v3:${id}`,
    );
  }, user.id);

  await page.context().setOffline(true);
  await page.goto("/expenses/new");
  await expect(page.getByRole("link", { name: /Back to maintenance logs/ }))
    .toBeVisible();
  await expect(page.locator('input[name="type"]')).toBeVisible();
  await page.locator('input[name="date"]').fill("2026-10-09");
  await page.locator('input[name="type"]').fill("Offline oil change");
  await page.locator('input[name="cost"]').fill("49.99");
  await page.locator('button[type="submit"]').click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page).toHaveURL(/\/expenses$/);

  await expect(page.getByText("Not synced yet")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByRole("status")).toContainText(
    "Offline · 1 record pending",
  );
  await page.context().setOffline(false);
  await expect(page.getByRole("status")).toContainText(
    "Online · all records synced",
  );
  const response = await page.request.get("/api/maintenance");
  const { maintenance } = await response.json();
  expect(maintenance).toHaveLength(1);
  expect(maintenance[0].type).toBe("Offline oil change");

  const replay = await page.request.post("/api/maintenance", {
    data: {
      date: "2026-10-09",
      type: "Offline oil change",
      cost: 49.99,
      clientMutationId: maintenance[0].clientMutationId,
    },
  });
  expect(replay.status()).toBe(200);
  const afterReplay = await page.request.get("/api/maintenance");
  expect((await afterReplay.json()).maintenance).toHaveLength(1);
});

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
  await expect(page.getByRole("link", { name: /Back to maintenance logs/ }))
    .toBeVisible();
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
