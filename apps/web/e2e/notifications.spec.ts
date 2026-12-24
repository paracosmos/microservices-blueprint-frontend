import { expect, test, type Page } from '@playwright/test';

const password = process.env.E2E_PASSWORD ?? 'correct-horse-battery';
const commenter = process.env.E2E_EMAIL ?? 'kim@example.com';

const signIn = async (page: Page, email: string, next: string) => {
  await page.goto(`/signin?next=${encodeURIComponent(next)}`);
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(password);
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page).toHaveURL((url) => url.pathname === next);
};

test('the notifications ask a visitor to sign in first', async ({ page }) => {
  await page.goto('/notifications');
  await expect(page).toHaveURL(/\/signin\?next=%2Fnotifications$/);
});

test('a comment notifies the author until it is opened', async ({
  page,
  browser,
}) => {
  test.skip(!!process.env.E2E_API_BASE_URL, 'a real backend notifies later');
  // A new author each time, so no notification is left from another run.
  const author = `author-${Date.now()}@example.com`;
  const signedUp = await page.request.post('/api/auth/signup', {
    headers: { origin: 'http://localhost:3000' },
    data: {
      email: author,
      password,
      nickname: 'author',
      agreedTermsIds: ['terms-tos-1'],
    },
  });
  expect(signedUp.ok()).toBe(true);

  await page.goto('/posts/new');
  await expect(
    page.getByRole('link', { name: '알림', exact: true }),
  ).toBeVisible();
  const title = `E2E notify ${Date.now()}`;
  await page.getByLabel('제목', { exact: true }).fill(title);
  const content = page.getByRole('textbox', { name: '내용' });
  await content.click();
  await content.pressSequentially('Comment on this.');
  await page.getByRole('button', { name: '등록' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  const post = new URL(page.url()).pathname;

  const other = await browser.newContext({ locale: 'ko-KR' });
  const reader = await other.newPage();
  await signIn(reader, commenter, post);
  await reader.getByLabel('댓글 쓰기').fill('Hello');
  await reader.getByRole('button', { name: '등록' }).click();
  await expect(reader.getByTestId('comments')).toContainText('Hello');
  await other.close();

  // Pages open to everyone, with a session only the refresh token can renew.
  for (const path of ['/', '/privacy', '/terms']) {
    await page.context().clearCookies({ name: /bp_access$/ });
    await page.goto(path);
    await expect(
      page.getByRole('link', { name: '알림, 안 읽음 1개' }),
      path,
    ).toBeVisible();
  }
  for (const width of [320, 360, 390, 1280]) {
    await page.setViewportSize({ width, height: 700 });
    for (const path of ['/me', '/']) {
      await page.goto(path);
      await expect(
        page.getByRole('link', { name: '알림, 안 읽음 1개' }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        ),
        `${path} at ${width}px`,
      ).toBe(0);
    }
  }

  await page.getByRole('link', { name: '알림, 안 읽음 1개' }).click();
  await expect(page).toHaveURL(/\/notifications$/);
  await page.getByRole('link', { name: '내 글에 댓글이 달렸습니다.' }).click();
  await expect(page).toHaveURL((url) => url.pathname === post);
  await expect(
    page.getByRole('link', { name: '알림', exact: true }),
  ).toBeVisible();
});
