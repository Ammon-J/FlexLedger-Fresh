# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: e2e\tests\account.spec.ts >> user can update profile, change password,
  and delete account
- Location: e2e\tests\account.spec.ts:3:1

# Error details

```
TypeError: apiRequestContext.post: Invalid URL
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | 
  3  | test("user can update profile, change password, and delete account", async ({ page }) => {
  4  |   const email = `account-${Date.now()}@example.test`;
  5  |   const initialPassword = "Password1";
  6  |   const updatedPassword = "Password2";
  7  | 
> 8  |   const registerRes = await page.request.post("/api/auth/register", {
     |                                          ^ TypeError: apiRequestContext.post: Invalid URL
  9  |     data: {
  10 |       firstName: "Initial",
  11 |       lastName: "Driver",
  12 |       email,
  13 |       password: initialPassword,
  14 |       confirmPassword: initialPassword,
  15 |     },
  16 |   });
  17 |   expect(registerRes.ok()).toBeTruthy();
  18 | 
  19 |   await page.goto("/account");
  20 |   await page.getByLabel(/first name/i).fill("Updated");
  21 |   await page.getByLabel(/default vehicle|vehicle/i).fill("2017 Ford Fusion");
  22 |   await page.getByRole("button", { name: /save|update/i }).click();
  23 |   await page.reload();
  24 |   await expect(page.getByLabel(/first name/i)).toHaveValue("Updated");
  25 |   await expect(page.getByLabel(/default vehicle|vehicle/i)).toHaveValue("2017 Ford Fusion");
  26 | 
  27 |   await page.goto("/account/password");
  28 |   await page.getByLabel(/current password/i).fill(initialPassword);
  29 |   await page.getByLabel(/new password/i).fill(updatedPassword);
  30 |   await page.getByLabel(/confirm password/i).fill(updatedPassword);
  31 |   await page.getByRole("button", { name: /save|update|change password/i }).click();
  32 | 
  33 |   await page.request.post("/api/auth/logout");
  34 |   await page.goto("/login");
  35 |   await page.getByLabel(/email/i).fill(email);
  36 |   await page.getByLabel(/password/i).fill(updatedPassword);
  37 |   await page.getByRole("button", { name: /log in|sign in/i }).click();
  38 |   await expect(page).toHaveURL(/\/dashboard/);
  39 | 
  40 |   await page.goto("/account/delete");
  41 |   await page.getByLabel(/current password|password/i).fill(updatedPassword);
  42 |   await page.getByLabel(/confirm|type delete/i).fill("DELETE");
  43 |   await page.getByRole("button", { name: /delete/i }).click();
  44 | 
  45 |   const failedLogin = await page.request.post("/api/auth/login", {
  46 |     data: { email, password: updatedPassword },
  47 |   });
  48 |   expect(failedLogin.ok()).toBeFalsy();
  49 | });
```
