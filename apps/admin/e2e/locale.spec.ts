import { expect, test } from '@playwright/test';

test.use({ locale: 'en-US' });

test('an English browser gets the admin sign-in in English', async ({
  page,
}) => {
  await page.goto('/signin');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByText('Admin sign-in')).toBeVisible();

  await page.getByRole('button', { name: 'Language: English' }).click();
  await page.getByRole('menuitemradio', { name: '한국어' }).click();
  await expect(page.getByText('관리자 로그인')).toBeVisible();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
});
