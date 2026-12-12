# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e\tests\blocks.spec.ts >> user can create, edit, persist, and delete a
  delivery block
- Location: e2e\tests\blocks.spec.ts:3:1

# Error details

```
TypeError: apiRequestContext.post: Invalid URL
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | 
  3  | test("user can create, edit, persist, and delete a delivery block", async ({ page }) => {
  4  |   const email = `blocks-${Date.now()}@example.test`;
> 5  |   const registerRes = await page.request.post("/api/auth/register", {
     |                                          ^ TypeError: apiRequestContext.post: Invalid URL
  6  |     data: {
  7  |       firstName: "Block",
  8  |       lastName: "Tester",
  9  |       email,
  10 |       password: "Password1",
  11 |       confirmPassword: "Password1",
  12 |     },
  13 |   });
  14 |   expect(registerRes.ok()).toBeTruthy();
  15 | 
  16 |   await page.goto("/blocks/new");
  17 |   await page.getByLabel(/date/i).fill("2026-10-08");
  18 |   await page.getByLabel(/start odometer/i).fill("41250");
  19 |   await page.getByLabel(/end odometer/i).fill("41318.5");
  20 |   await page.getByLabel(/earnings/i).fill("92.50");
  21 |   await page.getByLabel(/notes/i).fill("Evening route");
  22 |   await page.getByRole("button", { name: /save|add|create|submit/i }).click();
  23 | 
  24 |   await expect(page).toHaveURL(/\/dashboard/);
  25 |   await expect(page.getByText(/68\.5|92\.50|Evening route/)).toBeVisible();
  26 | 
  27 |   await page.getByRole("link", { name: /68\.5|92\.50|2026-10-08|view|details/i }).first().click();
  28 |   await expect(page).toHaveURL(/\/blocks\/[^/]+$/);
  29 | 
  30 |   await page.getByLabel(/notes/i).fill("Updated evening route");
  31 |   await page.getByRole("button", { name: /save|update/i }).click();
  32 |   await page.reload();
  33 |   await expect(page.getByText("Updated evening route")).toBeVisible();
  34 | 
  35 |   await page.getByRole("button", { name: /delete|remove/i }).click();
  36 |   await expect(page).toHaveURL(/\/dashboard/);
  37 |   await expect(page.getByText("Updated evening route")).toHaveCount(0);
  38 | });
```
