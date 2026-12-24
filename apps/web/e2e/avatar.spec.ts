import { expect, test } from '@playwright/test';

test('a member crops a photo, sees it on the account page and beside a post, and deletes it', async ({
  page,
}) => {
  test.skip(!!process.env.E2E_API_BASE_URL, 'needs a photo store');
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(message.text());
    }
  });
  // A new member each time, so no photo is left from another run.
  const signedUp = await page.request.post('/api/auth/signup', {
    headers: { origin: 'http://localhost:3000' },
    data: {
      email: `photo-${Date.now()}@example.com`,
      password: 'correct-horse-battery',
      nickname: 'photo',
      agreedTermsIds: ['terms-tos-1'],
    },
  });
  expect(signedUp.ok()).toBe(true);
  await page.goto('/me');
  await expect(page.getByText('P', { exact: true })).toBeVisible();

  // A wide picture, drawn by the browser: the left half red, the right half blue.
  const picture = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 400;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#f00';
    context.fillRect(0, 0, 400, 400);
    context.fillStyle = '#00f';
    context.fillRect(400, 0, 400, 400);
    return canvas.toDataURL('image/png').replace(/^.*,/, '');
  });
  await page.locator('input[type=file]').setInputFiles({
    name: 'wide.png',
    mimeType: 'image/png',
    buffer: Buffer.from(picture, 'base64'),
  });
  const dialog = page.getByRole('alertdialog', { name: '사진 자르기' });
  await expect(dialog).toBeVisible();
  for (const width of [320, 360, 1280]) {
    await page.setViewportSize({ width, height: 700 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  }
  // Dragging to the right brings the left, red part into view.
  const preview = dialog.getByRole('img', { name: '잘린 사진 미리보기' });
  const box = (await preview.boundingBox())!;
  await page.mouse.move(box.x + 10, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 10, box.y + box.height / 2, {
    steps: 5,
  });
  await page.mouse.up();
  await expect(dialog.getByLabel('가로 위치')).toHaveValue('0');
  await dialog.getByRole('button', { name: '저장' }).click();
  await expect(dialog).toBeHidden();

  const photo = page.getByRole('img', { name: '내 프로필 사진' });
  await expect(photo).toBeVisible();
  await page.reload();
  await expect(photo).toBeVisible();
  expect(
    await photo.evaluate((img: HTMLImageElement) => [
      img.naturalWidth,
      img.naturalHeight,
    ]),
  ).toEqual([256, 256]);

  // Long words must not push a phone's page sideways.
  const title = `Photo ${Date.now()} ${'w'.repeat(60)}`;
  const written = await page.request.post('/api/backend/api/v1/posts', {
    headers: { origin: 'http://localhost:3000' },
    data: { title, content: 'c' },
  });
  expect(written.ok()).toBe(true);
  await page.goto('/posts');
  const row = page.getByRole('listitem').filter({ hasText: title });
  await expect(row.locator('img')).toBeVisible();
  await row.getByRole('link', { name: title }).click();
  await expect(page.locator('article header img')).toBeVisible();
  const comments = page.getByTestId('comments');
  await page.getByLabel('댓글 쓰기').fill('c'.repeat(60));
  await page.getByRole('button', { name: '등록' }).click();
  await expect(comments.locator('img')).toBeVisible();
  await page.setViewportSize({ width: 320, height: 700 });
  const sideways = (box: Element) => box.scrollWidth - box.clientWidth;
  expect(await comments.evaluate(sideways)).toBeLessThanOrEqual(0);
  await page.goto('/posts');
  await expect(row).toBeVisible();
  expect(
    await page.getByTestId('post-list').evaluate(sideways),
  ).toBeLessThanOrEqual(0);
  await page.goto('/me');

  await page.getByRole('button', { name: '사진 지우기' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: '사진 지우기' })
    .click();
  await expect(page.getByText('P', { exact: true })).toBeVisible();
  await expect(photo).toBeHidden();
  expect(violations).toEqual([]);
});
