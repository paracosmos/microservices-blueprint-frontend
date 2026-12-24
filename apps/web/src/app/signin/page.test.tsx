import { screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { render, serverIntl } from '../../../test/intl';
import Page from './page';

vi.mock('next-intl/server', () => serverIntl);
vi.mock('@blueprint/app/locale-select', () => ({ LocaleSelect: () => null }));
vi.mock('@/components/sign-in', () => ({
  SignIn: ({ passwordHint }: { passwordHint?: ReactNode }) => passwordHint,
}));

const open = async (query: Record<string, string> = {}) =>
  render(await Page({ searchParams: Promise.resolve(query) }));
const resetLink = () =>
  screen.queryByRole('link', { name: '비밀번호를 잊으셨나요?' });

afterEach(() => vi.unstubAllEnvs());

describe('sign-in page', () => {
  it('links the password reset only when the switch is on', async () => {
    vi.stubEnv('PASSWORD_RESET_ENABLED', '');
    const { unmount } = await open();
    expect(resetLink()).toBeNull();
    unmount();

    vi.stubEnv('PASSWORD_RESET_ENABLED', 'true');
    await open();
    expect(resetLink()).toHaveAttribute('href', '/password-reset');
  });

  it('confirms a password that was just reset', async () => {
    await open({ reset: '1' });
    expect(screen.getByRole('status')).toHaveTextContent(
      '비밀번호를 바꿨습니다. 새 비밀번호로 로그인해 주세요.',
    );
  });
});
