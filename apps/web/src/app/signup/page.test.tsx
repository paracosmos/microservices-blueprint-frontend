import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { render, serverIntl } from '../../../test/intl';
import Page from './page';

const auth = vi.hoisted(() => ({
  fetchTermsInEffect: vi.fn(),
  getSession: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect ${path}`);
  }),
}));
vi.mock('next-intl/server', () => serverIntl);
vi.mock('@blueprint/app/locale-select', () => ({ LocaleSelect: () => null }));
vi.mock('@blueprint/auth', () => ({
  enabledOAuthProviders: () => [],
  fetchTermsInEffect: auth.fetchTermsInEffect,
  loadAuthConfig: () => ({}),
}));
vi.mock('@blueprint/auth/next', () => ({ getSession: auth.getSession }));
vi.mock('next/navigation', () => ({ redirect: auth.redirect }));
vi.mock('@/components/sign-up', () => ({
  SignUp: () => <form title="가입" />,
}));

const open = (query: Record<string, string> = {}) =>
  Page({ searchParams: Promise.resolve(query) });

beforeEach(() => {
  auth.getSession.mockResolvedValue(null);
  auth.fetchTermsInEffect.mockResolvedValue([]);
});

describe('sign-up page', () => {
  it('links the policies when no terms are published', async () => {
    render(await open({ next: '/posts/1' }));
    expect(screen.getByTitle('가입')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '이용약관' })).toHaveAttribute(
      'href',
      '/terms',
    );
    expect(
      screen.getByRole('link', { name: '개인정보처리방침' }),
    ).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: '로그인' })).toHaveAttribute(
      'href',
      '/signin?next=%2Fposts%2F1',
    );
  });

  it('offers no form when the terms cannot be read', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    auth.fetchTermsInEffect.mockRejectedValue(new Error('down'));
    render(await open());
    expect(screen.getByRole('alert')).toHaveTextContent(
      '지금은 가입할 수 없습니다.',
    );
    expect(screen.queryByTitle('가입')).not.toBeInTheDocument();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it('sends a signed-in member on, only within this site', async () => {
    auth.getSession.mockResolvedValue({ sub: 'u-1' });
    await expect(open({ next: '/posts/1' })).rejects.toThrow(
      'redirect /posts/1',
    );
    await expect(open({ next: '//evil.test' })).rejects.toThrow('redirect /me');
  });
});
