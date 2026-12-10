import { expect, test, type Page } from '@playwright/test';

const password = process.env.E2E_PASSWORD ?? 'correct-horse-battery';
const adminEmail = process.env.E2E_ADMIN_EMAIL ?? 'admin@example.com';
const memberEmail = process.env.E2E_EMAIL ?? 'kim@example.com';
const hasAdmin = !process.env.E2E_API_BASE_URL || !!process.env.E2E_ADMIN_EMAIL;

async function signIn(page: Page, email: string) {
  await page.goto('/');
  await expect(page).toHaveURL(/\/signin\?next=%2F$/);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('an admin reaches the dashboard', async ({ page }) => {
  test.skip(!hasAdmin, 'the backend has no admin account to test with');
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(message.text());
    }
  });
  await signIn(page, adminEmail);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByTestId('role')).toHaveText('admin');
  await expect(page.getByTestId('nickname')).not.toBeEmpty();

  await page.getByRole('link', { name: 'Posts' }).click();
  await expect(page.getByRole('heading', { name: 'Posts' })).toBeVisible();
  await expect(page.getByText(/\d+ posts/)).toBeVisible();
  const title = `Admin post ${Date.now()}`;
  await page.getByRole('link', { name: 'New post' }).click();
  await page.getByLabel('Title').fill(title);
  await page
    .getByRole('textbox', { name: 'Content' })
    .fill('Posted by an admin.');
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByTestId('post-content')).toHaveText(
    'Posted by an admin.',
  );
  await page.getByRole('link', { name: 'Dashboard' }).click();

  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.getByRole('menuitem', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  expect(violations).toEqual([]);
});

test('a member without the admin role is refused', async ({ page }) => {
  await signIn(page, memberEmail);
  await expect(
    page.getByRole('heading', { name: 'No admin access' }),
  ).toBeVisible();
  const response = await page.request.get('/api/backend/api/v1/users/me');
  expect(response.status()).toBe(403);
});

test('signing out from the dashboard ends the session', async ({ page }) => {
  test.skip(!hasAdmin, 'the backend has no admin account to test with');
  await signIn(page, adminEmail);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/signin$/);
});
