import { expect, test } from "@playwright/test";

test("user can create a delivery block offline and sync it once online", async ({ page }) => {
  const email = `offline-blocks-${Date.now()}@example.test`;
  const registerRes = await page.request.post("/api/auth/register", {
    data: {
      firstName: "Offline",
      lastName: "Block",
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
  await page.goto("/blocks/new");
  await expect(page.getByRole("link", { name: /Back to dashboard/ }))
    .toBeVisible();
  await expect(page.locator('input[name="startOdometer"]')).toBeVisible();
  await page.locator('input[name="date"]').fill("2026-10-09");
  await page.locator('input[name="startOdometer"]').fill("51000");
  await page.locator('input[name="endOdometer"]').fill("51025");
  await page.locator('button[type="submit"]').click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page).toHaveURL(/\/dashboard$/);

  await expect(page.getByRole("status")).toContainText(
    "Offline · 1 record pending",
  );
  await expect(page.getByText("Not synced yet")).toBeVisible();
  await page.context().setOffline(false);
  await expect(page.getByRole("status")).toContainText(
    "Online · all records synced",
  );
  const response = await page.request.get("/api/blocks");
  const { blocks } = await response.json();
  expect(blocks).toHaveLength(1);
  expect(blocks[0].milesDriven).toBe(25);

  const replay = await page.request.post("/api/blocks", {
    data: {
      date: "2026-10-09",
      startOdometer: 51000,
      endOdometer: 51025,
      clientMutationId: blocks[0].clientMutationId,
    },
  });
  expect(replay.status()).toBe(200);
  const afterReplay = await page.request.get("/api/blocks");
  expect((await afterReplay.json()).blocks).toHaveLength(1);
});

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
  await expect(page.getByRole("link", { name: /Back to dashboard/ }))
    .toBeVisible();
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
