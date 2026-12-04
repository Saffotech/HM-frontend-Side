import { test, expect } from '@playwright/test';

const PROTECTED_PATHS = [
  '/dashboard',
  '/doctor/dashboard',
  '/nurse/dashboard',
  '/lab/dashboard',
  '/pharmacy/prescriptions',
  '/receptionist/dashboard',
  '/ipd/dashboard',
  '/admin/dashboard',
  '/manager/dashboard',
];

test.describe('Staff login', () => {
  test('login page shows the current sign-in form', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await expect(page.locator('#staff-email')).toBeVisible();
    await expect(page.locator('#staff-password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^OPD$/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Doctor$/i })).toHaveCount(0);
  });

  test('signed-out visitors are sent from protected modules to login', async ({ page }) => {
    for (const path of PROTECTED_PATHS) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login$/);
    }
  });
});

test.describe('Credentialed session', () => {
  test('login, a module page, and logout when credentials are supplied', async ({ page }) => {
    const email = process.env.E2E_STAFF_EMAIL;
    const password = process.env.E2E_STAFF_PASSWORD;
    test.skip(
      !email || !password,
      'Set E2E_STAFF_EMAIL and E2E_STAFF_PASSWORD to exercise login and logout against a running API.',
    );

    await page.goto('/login');
    await page.locator('#staff-email').fill(email);
    await page.locator('#staff-password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).not.toHaveURL(/\/login$/, { timeout: 15000 });

    await page.getByRole('button', { name: /log out|logout|sign out/i }).click();
    await expect(page).toHaveURL(/\/login$/, { timeout: 15000 });
  });
});
