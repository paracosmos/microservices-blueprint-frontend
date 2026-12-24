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

test.describe('with the mock backend', () => {
  test.skip(
    !!process.env.E2E_API_BASE_URL,
    'needs the translations of the mock',
  );

  test('a sign-up in English shows translated terms and keeps the language for mail', async ({
    page,
  }) => {
    await page.goto('/signup');
    await page.getByText('Read Terms of service').click();
    await expect(page.getByText('1. Purpose')).toBeVisible();
    await expect(page.getByText(/the original applies/)).toBeVisible();
    await page.getByText('Read the Korean original').click();
    await expect(page.getByText('1. 목적')).toBeVisible();

    await page
      .getByLabel('Email', { exact: true })
      .fill(`en-${Date.now()}@example.com`);
    await page
      .getByLabel('Password', { exact: true })
      .fill('correct-horse-battery');
    await page.getByLabel('Nickname').fill('lee');
    await page.getByRole('checkbox', { name: /Terms of service/ }).check();
    await page.getByRole('button', { name: 'Sign up', exact: true }).click();
    await expect(page).toHaveURL(/\/me$/);

    await page
      .getByRole('button', { name: 'Mail and notification language' })
      .click();
    const language = page.getByRole('combobox', { name: 'Language' });
    await expect(language).toHaveValue('en');
    await language.selectOption('ko');
    await expect(page.getByText('Saved.')).toBeVisible();
    await page.reload();
    await page
      .getByRole('button', { name: 'Mail and notification language' })
      .click();
    await expect(language).toHaveValue('ko');
  });
});
