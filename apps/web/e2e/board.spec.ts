import { expect, test } from '@playwright/test';

// A 1x1 transparent PNG.
const PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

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

test('the quote button wraps the line and unwraps it again', async ({
  page,
}) => {
  await page.goto('/signin?next=%2Fposts%2Fnew');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/posts\/new$/);

  const content = page.getByRole('textbox', { name: 'Content' });
  const quote = page.getByRole('button', { name: 'Quote' });
  await content.click();
  await content.pressSequentially('Quoted');
  await quote.click();
  await expect(content.locator('blockquote')).toHaveText('Quoted');
  await content.pressSequentially(' line');
  await expect(content.locator('blockquote')).toHaveText('Quoted line');
  await quote.click();
  await expect(content.locator('blockquote')).toHaveCount(0);
  await expect(content).toHaveText('Quoted line');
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
  await page.getByTestId('image-input').setInputFiles({
    name: 'pixel.png',
    mimeType: 'image/png',
    buffer: PIXEL_PNG,
  });
  await expect(content.locator('img')).toBeVisible();
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByTestId('post-content').locator('strong')).toHaveText(
    'end-to-end',
  );
  await expect(
    page.getByTestId('post-content').locator('img'),
  ).toHaveJSProperty('naturalWidth', 1);

  await page.getByLabel('Add a comment').fill('First comment');
  await page.getByRole('button', { name: 'Comment' }).click();
  await expect(page.getByTestId('comments')).toContainText('First comment');

  await page.getByRole('button', { name: 'Delete post' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page).toHaveURL(/\/posts$/);
  await expect(page.getByRole('link', { name: title })).toHaveCount(0);
});
