import { expect, test, type Page } from '@playwright/test';

import { enterAdminCode } from './one-time-code';

const password = process.env.E2E_PASSWORD ?? 'correct-horse-battery';
const adminEmail = process.env.E2E_ADMIN_EMAIL ?? 'admin@example.com';
const suspendEmail = process.env.E2E_SUSPEND_EMAIL ?? 'suspend@example.com';
const useMock = !process.env.E2E_API_BASE_URL;
const MOCK_API = 'http://localhost:4011/api/v1';
const reporters = ['kim@example.com', 'lee@example.com', 'park@example.com'];
const ADMIN_API = '/api/backend/api/v1/admin';

test.skip(
  !useMock && !process.env.E2E_ADMIN_EMAIL,
  'the backend has no admin account to test with',
);

const signIn = async (page: Page, email: string) => {
  await page.goto('/signin');
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(password);
  await page.getByRole('button', { name: '로그인' }).click();
};

const signInAsAdmin = async (page: Page) => {
  await signIn(page, adminEmail);
  await enterAdminCode(page);
  await expect(page.getByRole('heading', { name: '대시보드' })).toBeVisible();
};

/** Presses a button, gives the reason and waits until the change is made. */
const act = async (page: Page, button: string, reason?: string) => {
  await page.getByRole('button', { name: button }).click();
  const dialog = page.getByRole('alertdialog');
  if (reason) {
    await dialog.getByLabel('사유').fill(reason);
  }
  await dialog.getByRole('button', { name: button.split(':')[0] }).click();
  await expect(dialog).toBeHidden();
};

const watchPolicy = (page: Page) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(message.text());
    }
  });
  return violations;
};

test.describe('a suspension', () => {
  test.skip(
    !useMock && !process.env.E2E_SUSPEND_EMAIL,
    'the backend has no member to suspend',
  );
  let memberId = '';

  test.afterEach(async ({ page, baseURL }) => {
    if (memberId) {
      await page.request.post(`${ADMIN_API}/members/${memberId}/unsuspend`, {
        headers: { origin: baseURL ?? '' },
        data: { reason: 'e2e clean-up' },
      });
    }
  });

  test('keeps a member out until it is lifted, and is logged', async ({
    page,
    browser,
    baseURL,
  }) => {
    const violations = watchPolicy(page);
    const reason = `e2e ${Date.now()}`;
    await signInAsAdmin(page);
    await page.getByRole('link', { name: '회원', exact: true }).click();
    const search = page.getByRole('searchbox', { name: '이메일·닉네임 검색' });
    await search.fill(suspendEmail);
    await search.press('Enter');
    await expect(page.getByText(/회원 1개/)).toBeVisible();
    expect(page.url()).not.toContain('suspend');
    await page.getByRole('table').getByRole('link').first().click();
    await expect(page).toHaveURL(/\/members\/[^/]+$/);
    memberId = new URL(page.url()).pathname.split('/').at(-1) ?? '';

    await act(page, '정지', reason);
    await expect(page.getByRole('button', { name: '정지 해제' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();

    const context = await browser.newContext({ baseURL });
    const member = await context.newPage();
    await signIn(member, suspendEmail);
    await expect(member.getByText('정지된 계정입니다.')).toBeVisible();

    await act(page, '정지 해제', reason);
    await expect(
      page.getByRole('button', { name: '정지', exact: true }),
    ).toBeVisible();
    await signIn(member, suspendEmail);
    await expect(
      member.getByRole('heading', { name: '관리자 권한 없음' }),
    ).toBeVisible();
    await context.close();

    await page.getByRole('link', { name: '감사 로그에서 보기' }).click();
    await expect(page).toHaveURL(new RegExp(`targetId=${memberId}`));
    const entries = page.getByRole('row').filter({ hasText: reason });
    await expect(entries).toHaveCount(2);
    await expect(entries.first()).toContainText('회원 정지 해제');
    expect(violations).toEqual([]);
  });
});

test('a half-filled time does not publish terms at once', async ({ page }) => {
  await signInAsAdmin(page);
  await page.goto('/terms/new');
  await page.getByLabel('버전').fill('e2e');
  await page.getByLabel('제목').fill('Never published');
  await page.getByLabel('내용').fill('Text');
  const time = page.getByLabel('시행 시각 (선택)');
  await time.focus();
  await page.keyboard.type('12');
  await page.getByRole('button', { name: '발행' }).click();
  await expect(
    page.getByText('날짜와 시각을 모두 입력하거나 모두 지우세요.'),
  ).toBeVisible();
  await expect(page.getByRole('alertdialog')).toBeHidden();
});

test('a hidden post is gone from the board until it is shown again', async ({
  page,
}) => {
  const violations = watchPolicy(page);
  const title = `Hide me ${Date.now()}`;
  const reason = `e2e ${title}`;
  await signInAsAdmin(page);
  await page.goto('/posts/new');
  await page.getByLabel('제목', { exact: true }).fill(title);
  await page.getByRole('textbox', { name: '내용' }).fill('Soon hidden.');
  await page.getByRole('button', { name: '등록' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  const id = new URL(page.url()).pathname.split('/').at(-1) ?? '';
  const onBoard = async () =>
    (await page.request.get(`/api/backend/api/v1/posts/${id}`)).status();
  expect(await onBoard()).toBe(200);

  await act(page, `숨김: ${title}`, reason);
  await expect(
    page.getByRole('button', { name: `숨김 해제: ${title}` }),
  ).toBeVisible();
  expect(await onBoard()).toBe(404);

  await page.getByRole('link', { name: `수정: ${title}` }).click();
  await page
    .getByRole('textbox', { name: '내용' })
    .getByText('Soon hidden.')
    .click();
  await page.keyboard.press('End');
  await page.keyboard.type(' Edited.');
  await page.getByRole('button', { name: '저장' }).click();
  await expect(page.getByText('Soon hidden. Edited.')).toBeVisible();
  expect(await onBoard()).toBe(404);

  await act(page, `숨김 해제: ${title}`, reason);
  await expect(
    page.getByRole('button', { name: `숨김: ${title}` }),
  ).toBeVisible();
  expect(await onBoard()).toBe(200);

  await page.goto(`/audit?targetId=${id}`);
  await page.getByRole('tab', { name: '콘텐츠' }).click();
  await expect(page.getByRole('row').filter({ hasText: reason })).toHaveCount(
    2,
  );
  await expect(page.getByRole('cell', { name: '글 수정' })).toBeVisible();
  await expect(page.getByText('변경: 내용')).toBeVisible();

  await page.goto(`/posts/${id}`);
  await act(page, `삭제: ${title}`);
  await expect(page.getByText('삭제됨')).toBeVisible();
  expect(await onBoard()).toBe(404);
  expect(violations).toEqual([]);
});

test('an admin adds a translation of the terms, and it is logged', async ({
  page,
}) => {
  test.skip(!!process.env.E2E_API_BASE_URL, 'a translation cannot be removed');
  // As low as a phone, so the dialog has to scroll to its buttons.
  await page.setViewportSize({ width: 1280, height: 500 });
  const violations = watchPolicy(page);
  await signInAsAdmin(page);
  await page.goto('/terms?kind=MARKETING');
  const add = page.getByRole('button', { name: /English 번역 등록/ });
  await add.click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByText('원문 보기').click();
  await dialog.getByLabel('제목').fill('Marketing messages');
  await dialog.getByLabel('내용').fill('We send news by email.\n'.repeat(40));
  await dialog.getByRole('button', { name: 'English 번역 등록' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('cell', { name: 'English' })).toBeVisible();
  await expect(add).toBeHidden();

  await page.goto('/audit?action=terms.translate');
  await expect(
    page.getByRole('cell', { name: '약관 번역 등록' }),
  ).toBeVisible();
  await expect(page.getByText('언어: en')).toBeVisible();
  expect(violations).toEqual([]);
});

test('reported posts are found and their reports dismissed', async ({
  page,
  request,
  baseURL,
}) => {
  // The three reporters exist in the mock only.
  test.skip(!useMock, 'a real backend has no such members');
  const violations = watchPolicy(page);
  const title = `Report me ${Date.now()}`;
  await signInAsAdmin(page);
  const headers = { origin: baseURL ?? '' };
  const created = await page.request.post('/api/backend/api/v1/posts', {
    headers,
    data: { title, content: 'Text' },
  });
  const { id } = await created.json();
  // Members have no session in this app, so they report at the backend itself.
  for (const email of reporters) {
    const login = await request.post(`${MOCK_API}/auth/signin`, {
      data: { email, password },
    });
    const { accessToken } = await login.json();
    const reported = await request.post(`${MOCK_API}/posts/${id}/reports`, {
      headers: { authorization: `Bearer ${accessToken}` },
      data: { reason: 'spam' },
    });
    expect(reported.status(), email).toBe(204);
  }

  await page.goto('/posts');
  await page.getByRole('combobox', { name: '신고' }).selectOption('true');
  await expect(page).toHaveURL(/reported=true/);
  await page.getByRole('link', { name: title, exact: true }).click();
  await expect(page.getByText('스팸·광고: 3건')).toBeVisible();
  await expect(page.getByText('숨김', { exact: true })).toBeVisible();
  await act(page, `신고 기각: ${title}`, 'checked');
  await expect(
    page.getByRole('button', { name: `숨김: ${title}` }),
  ).toBeVisible();
  await expect(page.getByText('처리할 신고')).toBeHidden();

  await page.goto('/posts?reported=true');
  await expect(page.getByText('게시글 0개')).toBeVisible();
  await page.goto(`/audit?targetId=${id}`);
  await page.getByRole('tab', { name: '콘텐츠' }).click();
  await expect(page.getByRole('cell', { name: '신고 기각' })).toBeVisible();
  await expect(page.getByText('처리한 신고: 3')).toBeVisible();
  expect(violations).toEqual([]);
});
