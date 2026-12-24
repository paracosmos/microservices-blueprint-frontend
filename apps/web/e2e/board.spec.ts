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
  await expect(page.getByRole('heading', { name: '게시판' })).toBeVisible();
});

test('board reads carry the member mark only after signing in', async ({
  page,
}) => {
  const listRead = () =>
    page.waitForRequest((request) =>
      request.url().includes('/api/backend/api/v1/posts?'),
    );
  const visitorRead = listRead();
  await page.goto('/posts');
  expect((await visitorRead).headers()['x-blueprint-viewer']).toBeUndefined();

  await page.goto('/signin?next=%2Fposts');
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(password);
  const memberRead = listRead();
  await page.getByRole('button', { name: '로그인' }).click();
  expect((await memberRead).headers()['x-blueprint-viewer']).toBe('member');
});

test('editing a post asks a visitor to sign in first', async ({ page }) => {
  await page.goto('/posts/p1/edit');
  await expect(page).toHaveURL(/\/signin\?next=%2Fposts%2Fp1%2Fedit$/);
});

test('writing a post asks a visitor to sign in first', async ({ page }) => {
  await page.goto('/posts/new');
  await expect(page).toHaveURL(/\/signin\?next=%2Fposts%2Fnew$/);
});

test('the quote button wraps the line and unwraps it again', async ({
  page,
}) => {
  await page.goto('/signin?next=%2Fposts%2Fnew');
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(password);
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page).toHaveURL(/\/posts\/new$/);

  const content = page.getByRole('textbox', { name: '내용' });
  const quote = page.getByRole('button', { name: '인용' });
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
  await page.getByRole('link', { name: '새 글' }).click();
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(password);
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page).toHaveURL(/\/posts\/new$/);

  await page.getByLabel('제목', { exact: true }).fill(title);
  const content = page.getByRole('textbox', { name: '내용' });
  await content.click();
  await content.pressSequentially('Written by the ');
  await page.getByRole('button', { name: '굵게' }).click();
  await content.pressSequentially('end-to-end');
  await page.getByRole('button', { name: '굵게' }).click();
  await content.pressSequentially(' test.');
  await page.getByTestId('image-input').setInputFiles({
    name: 'pixel.png',
    mimeType: 'image/png',
    buffer: PIXEL_PNG,
  });
  await expect(content.locator('img')).toBeVisible();
  await page.getByRole('button', { name: '등록' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByTestId('post-content').locator('strong')).toHaveText(
    'end-to-end',
  );
  await expect(
    page.getByTestId('post-content').locator('img'),
  ).toHaveJSProperty('naturalWidth', 1);

  const commentPosts: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/comments')) {
      commentPosts.push(request.url());
    }
  });
  await page.getByLabel('댓글 쓰기').fill('First comment');
  // A double click sends the comment once.
  await page.getByRole('button', { name: '등록' }).dblclick();
  await expect(page.getByTestId('comments')).toContainText('First comment');
  await expect(
    page.getByTestId('comments').getByText('First comment'),
  ).toHaveCount(1);
  expect(commentPosts).toHaveLength(1);
  await page.getByRole('button', { name: '댓글 삭제: First comment' }).click();
  await page.getByRole('button', { name: '삭제', exact: true }).click();
  await expect(page.getByTestId('comments')).not.toContainText('First comment');
  await expect(page.getByRole('heading', { name: '댓글' })).toBeFocused();

  await page.getByRole('link', { name: '게시글 수정' }).click();
  await expect(page).toHaveURL(/\/posts\/[^/]+\/edit$/);
  await page.getByLabel('제목', { exact: true }).fill(`${title} again`);
  await page
    .getByRole('textbox', { name: '내용' })
    .getByText('Written by the')
    .click();
  await page.keyboard.press('End');
  await page.keyboard.type(' Edited.');
  await page.getByRole('button', { name: '저장' }).click();
  await expect(
    page.getByRole('heading', { name: `${title} again` }),
  ).toBeVisible();
  await expect(page.getByTestId('post-content')).toContainText(
    'Written by the end-to-end test. Edited.',
  );
  await expect(page.getByTestId('post-content').locator('strong')).toHaveText(
    'end-to-end',
  );

  await page.getByRole('button', { name: '게시글 삭제' }).click();
  await page.getByRole('button', { name: '삭제', exact: true }).click();
  await expect(page).toHaveURL(/\/posts$/);
  await expect(page.getByRole('link', { name: title })).toHaveCount(0);
});

test('a member likes a post and takes the like back', async ({ page }) => {
  const title = `E2E like ${Date.now()}`;

  await page.goto('/signin?next=%2Fposts%2Fnew');
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(password);
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page).toHaveURL(/\/posts\/new$/);
  await page.getByLabel('제목', { exact: true }).fill(title);
  const content = page.getByRole('textbox', { name: '내용' });
  await content.click();
  await content.pressSequentially('Liked once.');
  await page.getByRole('button', { name: '등록' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();

  const like = page.getByRole('button', { name: /^좋아요 \d/ });
  await expect(like).toHaveText('좋아요 0');
  await expect(like).toBeEnabled();
  await like.click();
  await expect(like).toHaveText('좋아요 1');
  await expect(like).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(like).toHaveText('좋아요 1');
  await expect(like).toHaveAttribute('aria-pressed', 'true');
  await like.click();
  await expect(like).toHaveText('좋아요 0');
  await expect(like).toHaveAttribute('aria-pressed', 'false');

  await page.getByRole('button', { name: '게시글 삭제' }).click();
  await page.getByRole('button', { name: '삭제', exact: true }).click();
  await expect(page).toHaveURL(/\/posts$/);
});

test('a search stays in the address and the back button restores it', async ({
  page,
}) => {
  test.skip(!!process.env.E2E_API_BASE_URL, 'needs the search of the mock');
  await page.goto('/posts');
  const box = page.getByRole('searchbox', { name: '게시글 검색' });
  await box.fill('no such post');
  await box.press('Enter');
  await expect(page).toHaveURL(/\/posts\?q=no\+such\+post$/);
  await expect(page.getByText('조건에 맞는 게시글이 없습니다.')).toBeVisible();

  await page.reload();
  await expect(box).toHaveValue('no such post');

  await box.fill('another');
  await box.press('Enter');
  await expect(page).toHaveURL(/\?q=another$/);
  await page.goBack();
  await expect(box).toHaveValue('no such post');
  await page.goBack();
  await expect(page).toHaveURL(/\/posts$/);
  await expect(box).toHaveValue('');
});

test('a post is shared by its link and previewed until it is deleted', async ({
  page,
  context,
  request,
}) => {
  const title = `E2E share ${Date.now()}`;
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  // Without a share sheet, as on most desktops.
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'share', { value: undefined }),
  );
  await page.goto('/signin?next=%2Fposts%2Fnew');
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(password);
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page).toHaveURL(/\/posts\/new$/);
  await page.getByLabel('제목', { exact: true }).fill(title);
  const content = page.getByRole('textbox', { name: '내용' });
  await content.click();
  await content.pressSequentially('Worth sharing.');
  await page.getByRole('button', { name: '등록' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();

  await page.getByRole('button', { name: '공유' }).click();
  await expect(page.getByText('링크를 복사했습니다.')).toBeVisible();
  const url = page.url();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);

  const previewHead = async () => {
    const response = await request.get(url, {
      headers: { 'user-agent': 'facebookexternalhit/1.1' },
    });
    return (await response.text()).split('</head>')[0] ?? '';
  };
  const head = await previewHead();
  expect(head).toContain(`<meta property="og:title" content="${title}"/>`);
  expect(head).toContain(
    '<meta property="og:description" content="Worth sharing."/>',
  );

  await page.getByRole('button', { name: '게시글 삭제' }).click();
  await page.getByRole('button', { name: '삭제', exact: true }).click();
  await expect(page).toHaveURL(/\/posts$/);
  expect(await previewHead()).not.toContain(title);
});

test('a member reports a post of someone else', async ({ page, browser }) => {
  // Against a real backend each run would leave a report behind.
  test.skip(!!process.env.E2E_API_BASE_URL, 'a report cannot be taken back');
  const origin = 'http://localhost:3000';
  const written = await browser.newContext();
  const signedUp = await written.request.post('/api/auth/signup', {
    headers: { origin },
    data: {
      email: `reported-${Date.now()}@example.com`,
      password,
      nickname: 'reported',
      agreedTermsIds: ['terms-tos-1'],
    },
  });
  expect(signedUp.ok()).toBe(true);
  const created = await written.request.post('/api/backend/api/v1/posts', {
    headers: { origin },
    data: { title: 'Report me', content: 'Text' },
  });
  const { id } = await created.json();
  await written.close();

  await page.goto(`/signin?next=%2Fposts%2F${id}`);
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(password);
  await page.getByRole('button', { name: '로그인' }).click();
  const report = page.getByRole('button', { name: '신고' });
  for (const width of [320, 360]) {
    await page.setViewportSize({ width, height: 500 });
    await expect(report).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
      `${width}px`,
    ).toBe(0);
  }
  await report.click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('radio', { name: '스팸·광고' }).check();
  await dialog.getByRole('button', { name: '신고' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('신고했습니다.')).toBeVisible();
  await expect(report).toBeDisabled();
  await expect(report).toBeFocused();
});
