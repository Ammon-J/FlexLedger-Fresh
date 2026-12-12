# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e\tests\expenses.spec.ts >> user can create, edit, persist, and delete
  a maintenance expense
- Location: e2e\tests\expenses.spec.ts:3:1

# Error details

```
TypeError: apiRequestContext.post: Invalid URL
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | 
  3  | test("user can create, edit, persist, and delete a maintenance expense", async ({ page }) => {
  4  |   const email = `expenses-${Date.now()}@example.test`;
> 5  |   const registerRes = await page.request.post("/api/auth/register", {
     |                                          ^ TypeError: apiRequestContext.post: Invalid URL
  6  |     data: {
  7  |       firstName: "Expense",
  8  |       lastName: "Tester",
  9  |       email,
  10 |       password: "Password1",
  11 |       confirmPassword: "Password1",
  12 |     },
  13 |   });
  14 |   expect(registerRes.ok()).toBeTruthy();
  15 | 
  16 |   await page.goto("/expenses/new");
  17 |   await page.getByLabel(/date/i).fill("2026-10-08");
  18 |   await page.getByLabel(/type|repair|service/i).fill("Oil change");
  19 |   await page.getByLabel(/cost|amount/i).fill("49.99");
  20 |   await page.getByLabel(/notes/i).fill("Synthetic oil and filter");
  21 |   await page.getByRole("button", { name: /save|add|create|submit/i }).click();
  22 | 
  23 |   await expect(page).toHaveURL(/\/expenses/);
  24 |   await expect(page.getByText("Oil change")).toBeVisible();
  25 | 
  26 |   await page.getByRole("link", { name: /Oil change|49\.99|view|details/i }).first().click();
  27 |   await expect(page).toHaveURL(/\/expenses\/[^/]+$/);
  28 | 
  29 |   await page.getByLabel(/cost|amount/i).fill("54.25");
  30 |   await page.getByRole("button", { name: /save|update/i }).click();
  31 |   await page.reload();
  32 |   await expect(page.getByText(/54\.25/)).toBeVisible();
  33 | 
  34 |   await page.getByRole("button", { name: /delete|remove/i }).click();
  35 |   await expect(page).toHaveURL(/\/expenses/);
  36 |   await expect(page.getByText("Oil change")).toHaveCount(0);
  37 | });
```
