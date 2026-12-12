# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e\tests\auth.spec.ts >> user can sign up, log out, get redirected from
  /dashboard, and log back in
- Location: e2e\tests\auth.spec.ts:3:1

# Error details

```
Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
Call log:
  - navigating to "/signup", waiting until "load"
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | 
  3  | test("user can sign up, log out, get redirected from /dashboard, and log back in", async ({ page }) => {
  4  |   const email = `auth-${Date.now()}@example.test`;
  5  |   const password = "Password1";
  6  | 
> 7  |   await page.goto("/signup");
     |              ^ Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
  8  |   await page.getByLabel(/first name/i).fill("Test");
  9  |   await page.getByLabel(/last name/i).fill("Driver");
  10 |   await page.getByLabel(/email/i).fill(email);
  11 |   await page.getByLabel(/^password$/i).fill(password);
  12 |   await page.getByLabel(/confirm password/i).fill(password);
  13 |   await page.getByRole("button", { name: /sign up|create account|register/i }).click();
  14 | 
  15 |   await expect(page).toHaveURL(/\/dashboard/);
  16 | 
  17 |   const meBeforeLogout = await page.request.get("/api/auth/me");
  18 |   expect(meBeforeLogout.ok()).toBeTruthy();
  19 | 
  20 |   const logoutRes = await page.request.post("/api/auth/logout");
  21 |   expect(logoutRes.ok()).toBeTruthy();
  22 | 
  23 |   await page.goto("/dashboard");
  24 |   await expect(page).toHaveURL(/\/login/);
  25 | 
  26 |   await page.getByLabel(/email/i).fill(email);
  27 |   await page.getByLabel(/password/i).fill(password);
  28 |   await page.getByRole("button", { name: /log in|sign in/i }).click();
  29 |   await expect(page).toHaveURL(/\/dashboard/);
  30 | });
```
