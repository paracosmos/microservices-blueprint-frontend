import { expect, test, type Page } from '@playwright/test';

const email = process.env.E2E_EMAIL ?? 'kim@example.com';
const password = process.env.E2E_PASSWORD ?? 'correct-horse-battery';

async function signIn(page: Page) {
  await page.goto('/me');
  await expect(page).toHaveURL(/\/signin\?next=%2Fme$/);
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill(password);
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page).toHaveURL(/\/me$/);
}

test('a protected page sends a visitor to sign in and back', async ({
  page,
}) => {
  await signIn(page);
  await expect(page.getByTestId('nickname')).toContainText(/님으로 로그인됨/);
});

test('session cookies are httpOnly and invisible to scripts', async ({
  page,
  context,
}) => {
  await signIn(page);
  const cookies = await context.cookies();
  const session = cookies.filter((cookie) => cookie.name.includes('bp_'));
  expect(session.length).toBeGreaterThan(0);
  for (const cookie of session) {
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe('Lax');
  }
  expect(await page.evaluate(() => document.cookie)).not.toContain('bp_');
});

test('wrong credentials show an error', async ({ page }) => {
  await page.goto('/signin');
  await page.getByLabel('이메일').fill(email);
  await page.getByLabel('비밀번호').fill('wrong-password');
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(
    page.getByText('이메일 또는 비밀번호가 올바르지 않습니다.'),
  ).toBeVisible();
});

test('a sign-in over the rate limit asks to wait', async ({ page }) => {
  await page.goto('/signin');
  await page.getByLabel('이메일').fill('limited@example.com');
  await page.getByLabel('비밀번호').fill(password);
  const answer = page.waitForResponse('**/api/auth/signin');
  await page.getByRole('button', { name: '로그인' }).click();
  expect((await answer).status()).toBe(429);
  expect((await answer).headers()['retry-after']).toBe('1');
  await expect(
    page.getByText('로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.'),
  ).toBeVisible();
});

test('an expired access token is refreshed on the server', async ({
  page,
  context,
}) => {
  await signIn(page);
  const cookies = await context.cookies();
  const access = cookies.find((cookie) => cookie.name.endsWith('bp_access'));
  expect(access).toBeDefined();
  await context.clearCookies({ name: access!.name });

  await page.goto('/me');
  await expect(page).toHaveURL(/\/me$/);
  await expect(page.getByTestId('nickname')).toContainText(/님으로 로그인됨/);
  expect(
    (await context.cookies()).some((cookie) => cookie.name === access!.name),
  ).toBe(true);
});

test('sign out ends the session', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: '로그아웃' }).click();
  await expect(page).toHaveURL(/\/signin$/);
  await page.goto('/me');
  await expect(page).toHaveURL(/\/signin\?next=/);
});

test('sign out revokes the refresh token on the backend', async ({
  page,
  context,
}) => {
  await signIn(page);
  const refresh = (await context.cookies()).find((cookie) =>
    cookie.name.endsWith('bp_refresh'),
  );
  expect(refresh).toBeDefined();
  await page.getByRole('button', { name: '로그아웃' }).click();
  await expect(page).toHaveURL(/\/signin$/);

  await context.addCookies([refresh!]);
  await page.goto('/me');
  await expect(page).toHaveURL(/\/signin\?next=/);
});

test('pages carry a nonce CSP and run without violations', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) {
      violations.push(message.text());
    }
  });
  await page.goto('/signup');
  await expect(page.getByRole('button', { name: '가입하기' })).toBeVisible();
  const response = await page.goto('/signin');
  expect(response?.headers()['content-security-policy']).toMatch(
    /script-src 'self' 'nonce-/,
  );
  expect(response?.headers()['x-frame-options']).toBe('DENY');
  await signIn(page);
  await expect(page.getByTestId('nickname')).toContainText(/님으로 로그인됨/);
  await page.getByRole('button', { name: '테마 변경' }).click();
  await page.getByRole('menuitem', { name: '다크' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  expect(violations).toEqual([]);
});

test('the BFF refuses API calls without a session', async ({ request }) => {
  const response = await request.get('/api/backend/api/v1/users/me');
  expect(response.status()).toBe(401);
});

test('the service worker script is served without a session and never cached', async ({
  request,
}) => {
  const response = await request.get('/sw.js', { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers()['cache-control']).toContain('no-cache');
  expect(await response.text()).toContain("addEventListener('push'");
});

// Members outlive a run on the backend, so each sign-up takes a new address.
const newEmail = () => `e2e-${crypto.randomUUID()}@example.com`;

async function fillSignUp(page: Page, address: string) {
  await page.getByLabel('이메일', { exact: true }).fill(address);
  await page.getByLabel('비밀번호', { exact: true }).fill(password);
  await page.getByLabel('닉네임', { exact: true }).fill('새 회원');
}

async function agreeToAll(page: Page) {
  const all = page.getByRole('checkbox', { name: '전체 동의' });
  const single = page.getByRole('checkbox');
  if (await all.count()) {
    await all.check();
  } else if (await single.count()) {
    await single.check();
  }
}

test('a visitor signs up from the sign-in page and can sign in again', async ({
  page,
}) => {
  const address = newEmail();
  await page.goto('/signin');
  await page.getByRole('link', { name: '회원가입' }).click();
  await expect(page).toHaveURL(/\/signup\?next=%2Fme$/);
  await fillSignUp(page, address);
  await agreeToAll(page);
  await page.getByRole('button', { name: '가입하기' }).click();
  await expect(page).toHaveURL(/\/me$/);
  await expect(page.getByTestId('nickname')).toContainText('새 회원');

  await page.getByRole('button', { name: '로그아웃' }).click();
  await expect(page).toHaveURL(/\/signin$/);
  await page.getByLabel('이메일').fill(address);
  await page.getByLabel('비밀번호').fill(password);
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page).toHaveURL(/\/me$/);
});

test('sign-up refuses an email that has an account', async ({ page }) => {
  await page.goto('/signup');
  await fillSignUp(page, email);
  await agreeToAll(page);
  await page.getByRole('button', { name: '가입하기' }).click();
  await expect(page.getByText(/이미 가입된 이메일입니다/)).toBeVisible();
  await expect(page).toHaveURL(/\/signup$/);
});

test('sign-up needs the required terms', async ({ page }) => {
  test.skip(!!process.env.E2E_API_BASE_URL, 'needs the terms of the mock');
  await page.goto('/signup');
  await fillSignUp(page, newEmail());
  await page.getByRole('button', { name: '가입하기' }).click();
  await expect(page.getByText('필수 약관에 모두 동의해 주세요.')).toBeVisible();
  await expect(page).toHaveURL(/\/signup$/);
});

test('a signed-in member skips the sign-up page', async ({ page }) => {
  await signIn(page);
  await page.goto('/signup');
  await expect(page).toHaveURL(/\/me$/);
});

test('sign-in confirms an account that was just created', async ({ page }) => {
  await page.goto('/signin?joined=1');
  await expect(page.getByRole('status')).toHaveText(
    '가입되었습니다. 로그인해 주세요.',
  );
});

test('a member resets a forgotten password from the sign-in page', async ({
  page,
}) => {
  test.skip(!!process.env.E2E_API_BASE_URL, 'needs the code of the mock');
  await page.goto('/signin');
  await page.getByRole('link', { name: '비밀번호를 잊으셨나요?' }).click();
  await expect(page).toHaveURL(/\/password-reset$/);
  await page.getByLabel('이메일').fill(email);
  await page.getByRole('button', { name: '코드 받기' }).click();

  const change = page.getByRole('button', { name: '비밀번호 바꾸기' });
  await page.getByLabel('코드', { exact: true }).fill('ZZZZ-ZZZZ');
  await page.getByLabel('새 비밀번호', { exact: true }).fill(password);
  await page.getByLabel('새 비밀번호 확인').fill(password);
  await change.click();
  await expect(
    page.getByText(/코드가 올바르지 않거나 만료되었습니다/),
  ).toBeVisible();

  await page.getByLabel('코드', { exact: true }).fill('ab12-cd34');
  await change.click();
  await expect(page).toHaveURL(/\/signin\?reset=1$/);
  await expect(page.getByRole('status')).toHaveText(
    '비밀번호를 바꿨습니다. 새 비밀번호로 로그인해 주세요.',
  );
});

test('a new member verifies the email after signing in from the link', async ({
  page,
}) => {
  test.skip(!!process.env.E2E_API_BASE_URL, 'needs the token of the mock');
  const address = newEmail();
  await page.goto('/signup');
  await fillSignUp(page, address);
  await agreeToAll(page);
  await page.getByRole('button', { name: '가입하기' }).click();
  await expect(page).toHaveURL(/\/me$/);
  await expect(page.getByText('이메일 미인증')).toBeVisible();
  await page.getByRole('button', { name: '인증 메일 보내기' }).click();
  await expect(page.getByText(/메일을 보냈습니다/)).toBeVisible();
  await page.getByRole('button', { name: '로그아웃' }).click();
  await expect(page).toHaveURL(/\/signin$/);

  await page.goto(`/verify-email#token=verify-${address}`);
  await page.getByRole('link', { name: '로그인하고 인증하기' }).click();
  await expect(page).toHaveURL(/\/signin\?next=%2Fverify-email$/);
  await page.getByLabel('이메일').fill(address);
  await page.getByLabel('비밀번호').fill(password);
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page).toHaveURL(/\/verify-email$/);
  await page.getByRole('button', { name: '인증하기' }).click();
  await expect(page.getByText('이메일이 인증되었습니다.')).toBeVisible();

  await page.getByRole('link', { name: '내 계정으로 가기' }).click();
  await expect(page).toHaveURL(/\/me$/);
  await page.getByRole('button', { name: '로그인 수단' }).click();
  await expect(page.getByText(/로그인할 수 있습니다/)).toBeVisible();
  await expect(page.getByText('이메일 미인증')).toBeHidden();
});

test('a verification link leaves the address at once and renews the session', async ({
  page,
  context,
}) => {
  await signIn(page);
  const access = (await context.cookies()).find((cookie) =>
    cookie.name.endsWith('bp_access'),
  );
  await context.clearCookies({ name: access!.name });
  await page.goto('/verify-email#token=unknown');
  await expect(page.getByRole('button', { name: '인증하기' })).toBeVisible();
  await expect(page).toHaveURL(/\/verify-email$/);
  await page.reload();
  await expect(page.getByRole('button', { name: '인증하기' })).toBeVisible();
});
