import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import Page from './page';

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
  it('is there only when the switch is on', () => {
    vi.stubEnv('PASSWORD_RESET_ENABLED', '');
    expect(() => Page()).toThrow('not found');

    vi.stubEnv('PASSWORD_RESET_ENABLED', 'true');
    render(Page());
    expect(screen.getByTitle('재설정')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: '로그인으로 돌아가기' }),
    ).toHaveAttribute('href', '/signin');
  });
});
