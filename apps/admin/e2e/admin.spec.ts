import { expect, test, type Page } from '@playwright/test';

import { enterAdminCode } from './one-time-code';

const password = process.env.E2E_PASSWORD ?? 'correct-horse-battery';
const adminEmail = process.env.E2E_ADMIN_EMAIL ?? 'admin@example.com';
const memberEmail = process.env.E2E_EMAIL ?? 'kim@example.com';
const hasAdmin = !process.env.E2E_API_BASE_URL || !!process.env.E2E_ADMIN_EMAIL;

async function signIn(page: Page, email: string) {
  await page.goto('/');
  await expect(page).toHaveURL(/\/signin\?next=%2F$/);
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(password);
  await page.getByRole('button', { name: '로그인' }).click();
  if (email === adminEmail) {
    await enterAdminCode(page);
  }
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
  await expect(page.getByRole('heading', { name: '대시보드' })).toBeVisible();
  await expect(page.getByTestId('role')).toHaveText('admin');
  await expect(page.getByTestId('nickname')).not.toBeEmpty();

  await page.getByRole('link', { name: '게시글' }).click();
  await expect(page.getByRole('heading', { name: '게시글' })).toBeVisible();
  await expect(page.getByText(/게시글 \d+개/)).toBeVisible();
  const title = `Admin post ${Date.now()}`;
  await page.getByRole('link', { name: '새 글' }).click();
  await page.getByLabel('제목', { exact: true }).fill(title);
  await page.getByRole('textbox', { name: '내용' }).fill('Posted by an admin.');
  await page.getByRole('button', { name: '등록' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByTestId('post-content')).toHaveText(
    'Posted by an admin.',
  );
  await page.getByRole('link', { name: '대시보드' }).click();

  await page.getByRole('button', { name: '테마 변경' }).click();
  await page.getByRole('menuitem', { name: '다크' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  expect(violations).toEqual([]);
});

test('a member without the admin role is refused', async ({ page }) => {
  await signIn(page, memberEmail);
  await expect(
    page.getByRole('heading', { name: '관리자 권한 없음' }),
  ).toBeVisible();
  const response = await page.request.get('/api/backend/api/v1/users/me');
  expect(response.status()).toBe(403);
});

test('signing out from the dashboard ends the session', async ({ page }) => {
  test.skip(!hasAdmin, 'the backend has no admin account to test with');
  await signIn(page, adminEmail);
  await page.getByRole('button', { name: '로그아웃' }).click();
  await expect(page).toHaveURL(/\/signin$/);
});
