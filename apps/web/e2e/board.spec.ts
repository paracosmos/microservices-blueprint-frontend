import { expect, test } from '@playwright/test';

const email = process.env.E2E_EMAIL ?? 'kim@example.com';
const password = process.env.E2E_PASSWORD ?? 'correct-horse-battery';

test('a visitor reads the board without signing in', async ({ page }) => {
  await page.goto('/posts');
  await expect(page).toHaveURL(/\/posts$/);
  await expect(page.getByRole('heading', { name: 'Board' })).toBeVisible();
});

test('writing a post asks a visitor to sign in first', async ({ page }) => {
  await page.goto('/posts/new');
  await expect(page).toHaveURL(/\/signin\?next=%2Fposts%2Fnew$/);
});

test('a member posts, comments and deletes', async ({ page }) => {
  const title = `E2E post ${Date.now()}`;

  await page.goto('/posts');
  await page.getByRole('link', { name: 'New post' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/posts\/new$/);

  await page.getByLabel('Title').fill(title);
  const content = page.getByRole('textbox', { name: 'Content' });
  await content.click();
  await content.pressSequentially('Written by the ');
  await page.getByRole('button', { name: 'Bold' }).click();
  await content.pressSequentially('end-to-end');
  await page.getByRole('button', { name: 'Bold' }).click();
  await content.pressSequentially(' test.');
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByTestId('post-content').locator('strong')).toHaveText(
    'end-to-end',
  );

  await page.getByLabel('Add a comment').fill('First comment');
  await page.getByRole('button', { name: 'Comment' }).click();
  await expect(page.getByTestId('comments')).toContainText('First comment');

  await page.getByRole('button', { name: 'Delete post' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page).toHaveURL(/\/posts$/);
  await expect(page.getByRole('link', { name: title })).toHaveCount(0);
});
