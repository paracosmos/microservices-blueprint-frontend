import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { render, serverIntl } from '../../../test/intl';
import Page from './page';

vi.mock('next-intl/server', () => serverIntl);
vi.mock('@blueprint/app/locale-select', () => ({ LocaleSelect: () => null }));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('not found');
  },
}));
vi.mock('@/components/password-reset', () => ({
  PasswordReset: () => <form title="재설정" />,
}));

afterEach(() => vi.unstubAllEnvs());

describe('password reset page', () => {
  it('is there only when the switch is on', async () => {
    vi.stubEnv('PASSWORD_RESET_ENABLED', '');
    await expect(Page()).rejects.toThrow('not found');

    vi.stubEnv('PASSWORD_RESET_ENABLED', 'true');
    render(await Page());
    expect(screen.getByTitle('재설정')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: '로그인으로 돌아가기' }),
    ).toHaveAttribute('href', '/signin');
  });
});
