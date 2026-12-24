import { expect, test } from '@playwright/test';

test.use({ locale: 'en-US' });

test('an English browser gets English, and a switch to Korean stays', async ({
  page,
}) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(message.text());
    }
  });
  await page.goto('/signin');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(
    page.getByRole('button', { name: 'Sign in', exact: true }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Language: English' }).click();
  await page.getByRole('menuitemradio', { name: '한국어' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
  await expect(
    page.getByRole('button', { name: '로그인', exact: true }),
  ).toBeVisible();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
  await page.goto('/privacy');
  await expect(
    page.getByRole('heading', { name: '개인정보처리방침' }),
  ).toBeVisible();
  expect(violations).toEqual([]);
});
