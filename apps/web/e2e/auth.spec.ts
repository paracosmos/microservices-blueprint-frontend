import { expect, test, type Page } from '@playwright/test';

const email = process.env.E2E_EMAIL ?? 'kim@example.com';
const password = process.env.E2E_PASSWORD ?? 'correct-horse-battery';

async function signIn(page: Page) {
  await page.goto('/me');
  await expect(page).toHaveURL(/\/signin\?next=%2Fme$/);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/me$/);
}

test('a protected page sends a visitor to sign in and back', async ({
  page,
}) => {
  await signIn(page);
  await expect(page.getByTestId('nickname')).toContainText('Signed in as');
});

test('session cookies are httpOnly and invisible to scripts', async ({
  page,
  context,
}) => {
  await signIn(page);
  const cookies = await context.cookies();
  const session = cookies.filter((cookie) => cookie.name.includes('bp_'));
  expect(session.length).toBeGreaterThan(0);
  for (const cookie of session) {
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe('Lax');
  }
  expect(await page.evaluate(() => document.cookie)).not.toContain('bp_');
});

test('wrong credentials show an error', async ({ page }) => {
  await page.goto('/signin');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Wrong email or password.')).toBeVisible();
});

test('an expired access token is refreshed on the server', async ({
  page,
  context,
}) => {
  await signIn(page);
  const cookies = await context.cookies();
  const access = cookies.find((cookie) => cookie.name.endsWith('bp_access'));
  expect(access).toBeDefined();
  await context.clearCookies({ name: access!.name });

  await page.goto('/me');
  await expect(page).toHaveURL(/\/me$/);
  await expect(page.getByTestId('nickname')).toContainText('Signed in as');
  expect(
    (await context.cookies()).some((cookie) => cookie.name === access!.name),
  ).toBe(true);
});

test('sign out ends the session', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/signin$/);
  await page.goto('/me');
  await expect(page).toHaveURL(/\/signin\?next=/);
});

test('sign out revokes the refresh token on the backend', async ({
  page,
  context,
}) => {
  await signIn(page);
  const refresh = (await context.cookies()).find((cookie) =>
    cookie.name.endsWith('bp_refresh'),
  );
  expect(refresh).toBeDefined();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/signin$/);

  await context.addCookies([refresh!]);
  await page.goto('/me');
  await expect(page).toHaveURL(/\/signin\?next=/);
});

test('pages carry a nonce CSP and run without violations', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(message.text());
    }
  });
  const response = await page.goto('/signin');
  expect(response?.headers()['content-security-policy']).toMatch(
    /script-src 'self' 'nonce-/,
  );
  expect(response?.headers()['x-frame-options']).toBe('DENY');
  await signIn(page);
  await expect(page.getByTestId('nickname')).toContainText('Signed in as');
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await page.getByRole('menuitem', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  expect(violations).toEqual([]);
});

test('the BFF refuses API calls without a session', async ({ request }) => {
  const response = await request.get('/api/backend/api/v1/users/me');
  expect(response.status()).toBe(401);
});

test('the service worker script is served without a session and never cached', async ({
  request,
}) => {
  const response = await request.get('/sw.js', { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers()['cache-control']).toContain('no-cache');
  expect(await response.text()).toContain("addEventListener('push'");
});
