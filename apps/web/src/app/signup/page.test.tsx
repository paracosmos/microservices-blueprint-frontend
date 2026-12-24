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
const getLocale = vi.hoisted(() => vi.fn(async () => 'ko'));
vi.mock('next-intl/server', () => ({ ...serverIntl, getLocale }));
vi.mock('@blueprint/app/locale-select', () => ({ LocaleSelect: () => null }));
vi.mock('@blueprint/auth', () => ({
  enabledOAuthProviders: () => [],
  fetchTermsInEffect: auth.fetchTermsInEffect,
  loadAuthConfig: () => ({}),
}));
vi.mock('@blueprint/auth/next', () => ({ getSession: auth.getSession }));
vi.mock('next/navigation', () => ({ redirect: auth.redirect }));
vi.mock('@/components/sign-up', () => ({
  SignUp: ({ locale, terms, originals }: SignUpProps) => (
    <form title="가입" lang={locale}>
      {[...terms, ...originals].map(({ title }) => (
        <p key={title}>{title}</p>
      ))}
    </form>
  ),
}));

interface SignUpProps {
  locale: string;
  terms: { title: string }[];
  originals: { title: string }[];
}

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

  it('shows a translation with its original, in the language of the page', async () => {
    const original = { id: 't-1', locale: 'ko', title: '원문' };
    auth.fetchTermsInEffect.mockClear();
    auth.fetchTermsInEffect.mockImplementation(
      async (_config: object, locale: string) =>
        locale === 'en'
          ? [{ ...original, locale, title: 'Terms' }]
          : [original],
    );
    const { unmount } = render(await open());
    expect(auth.fetchTermsInEffect.mock.calls).toEqual([[{}, 'ko']]);
    expect(screen.getByTitle('가입')).toHaveAttribute('lang', 'ko');
    unmount();

    getLocale.mockResolvedValueOnce('en');
    render(await open());
    expect(screen.getByTitle('가입')).toHaveAttribute('lang', 'en');
    expect(screen.getByText('Terms')).toBeInTheDocument();
    expect(screen.getByText('원문')).toBeInTheDocument();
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
