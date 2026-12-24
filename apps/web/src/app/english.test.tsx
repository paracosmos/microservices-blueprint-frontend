import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useTranslations } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

import { messages, render } from '../../test/intl';
import { ConfirmWithCode } from '@/components/confirm-with-code';
import { ConnectedAccounts } from '@/components/connected-accounts';
import { NotificationList } from '@/components/notifications/notification-list';
import { NotificationsLink } from '@/components/notifications/notifications-link';
import { PasswordChange } from '@/components/password-change';
import { PasswordReset } from '@/components/password-reset';
import { SocialSignIn } from '@/components/social-sign-in';
import { SECTION, SettingsAccordion } from '@/components/settings-section';
import { TwoStep } from '@/components/two-step';
import { VerifyEmail } from '@/components/verify-email';

import { SignUpForm } from '@blueprint/ui/blocks/sign-up-form';

import PrivacyPage, {
  generateMetadata as privacyMetadata,
} from './privacy/page';
import SignInPage from './signin/page';
import TermsPage from './terms/page';

vi.mock('next-intl/server', async () => {
  const { createServerIntl } = await import('@blueprint/i18n/testing');
  const { messages } = await import('../../test/intl');
  return createServerIntl(messages, 'en');
});
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
}));
vi.mock('@/components/sign-in', () => ({ SignIn: () => null }));
// Reads the session on the server.
vi.mock('@/components/notifications/member-notifications', () => ({
  MemberNotifications: () => null,
}));

const HANGUL = /\p{Script=Hangul}/u;
const inEnglish = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>,
    { locale: 'en' },
  );
/** The page text without the language names, which stay in their own language. */
const pageText = () => (document.body.textContent ?? '').replace('한국어', '');

describe('the web app in English', () => {
  it('shows the policies with a note on the original', async () => {
    expect(await privacyMetadata()).toEqual({
      title: 'Privacy policy | Blueprint',
    });
    const { unmount } = inEnglish(await PrivacyPage());
    expect(
      screen.getByRole('heading', { name: 'Privacy policy' }),
    ).toBeInTheDocument();
    expect(pageText()).toContain('the Korean original applies');
    expect(pageText()).toContain('NEXT_LOCALE');
    expect(pageText()).not.toMatch(HANGUL);
    unmount();

    inEnglish(await TermsPage());
    expect(
      screen.getByRole('heading', { name: 'Terms of service' }),
    ).toBeInTheDocument();
    expect(pageText()).toContain('Effective date: 2026-12-16');
    expect(pageText()).not.toMatch(HANGUL);
  });

  it('keeps the links inside the sign-in sentences', async () => {
    inEnglish(
      await SignInPage({ searchParams: Promise.resolve({ joined: '1' }) }),
    );
    expect(screen.getByRole('status')).toHaveTextContent('You are signed up.');
    expect(
      screen.getByRole('link', { name: 'terms of service' }),
    ).toHaveAttribute('href', '/terms');
    expect(pageText()).toContain(
      'By signing in you agree to the terms of service and the privacy policy.',
    );
    expect(pageText()).not.toMatch(HANGUL);
  });

  it('shows the forms and messages', () => {
    inEnglish(
      <>
        <PasswordReset hasSocialSignIn />
        <VerifyEmail signedIn={false} />
        <SocialSignIn
          providers={['google', 'github']}
          next="/me"
          error="account_exists"
          link="github"
        />
        <ConfirmWithCode
          open
          onOpenChange={vi.fn()}
          title="t"
          description="d"
          confirmLabel="c"
          needsCode={false}
          offerSetup
          onConfirm={vi.fn()}
        />
      </>,
    );
    expect(pageText()).toContain('Continue with Google');
    expect(pageText()).toContain('connect your GitHub account');
    expect(pageText()).toContain('Set up two-step sign-in');
    expect(pageText()).not.toMatch(HANGUL);
  });

  it('shows the notifications', async () => {
    const row = {
      kind: 'COMMENT_ON_POST',
      payload: { postId: 'p1' },
      createdAt: '2026-12-24T03:00:00Z',
      readAt: null,
    };
    vi.stubGlobal('fetch', async () =>
      Response.json([
        { ...row, id: 'a' },
        { ...row, id: 'b', kind: 'NEW' },
      ]),
    );
    inEnglish(
      <>
        <NotificationsLink memberId="u-kim" />
        <NotificationList memberId="u-kim" />
      </>,
    );
    expect(
      await screen.findByRole('link', { name: 'Notifications, 2 unread' }),
    ).toBeInTheDocument();
    expect(pageText()).toContain('Someone commented on your post.');
    expect(pageText()).not.toMatch(HANGUL);
    vi.unstubAllGlobals();
  });

  it('shows the account settings', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({
        password: true,
        providers: ['github'],
        totpAvailable: true,
        totpEnabled: true,
        recoveryCodesLeft: 3,
      }),
    );
    inEnglish(
      <SettingsAccordion initial={Object.values(SECTION)}>
        <ConnectedAccounts
          providers={[
            { id: 'github', label: 'GitHub', linkPath: '/link/github' },
          ]}
          linked="github"
        />
        <PasswordChange />
        <TwoStep />
      </SettingsAccordion>,
    );
    expect(
      await screen.findByRole('button', { name: 'Disconnect' }),
    ).toBeInTheDocument();
    expect(await screen.findByLabelText('Current password')).toBeVisible();
    await waitFor(() => expect(pageText()).toMatch(/\b3\b/));
    expect(pageText()).not.toMatch(HANGUL);
    vi.unstubAllGlobals();
  });

  it('shows the sign-up form and its refusals', async () => {
    const { container } = inEnglish(
      <SignUpForm
        terms={[
          {
            id: 't1',
            kind: 'TOS',
            version: '1',
            title: 'Terms',
            content: 'Text',
            contentUrl: null,
            required: true,
            effectiveAt: '2026-01-01T00:00:00Z',
          },
        ]}
        onSubmit={vi.fn()}
      />,
    );
    fireEvent.submit(container.querySelector('form')!);
    expect(await screen.findAllByRole('alert')).not.toHaveLength(0);
    expect(pageText()).not.toMatch(HANGUL);
  });
});

it('refuses a key that has no text', () => {
  const Probe = () => {
    const t = useTranslations('home');
    // @ts-expect-error -- not in messages/ko.json
    return t('missing');
  };
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  expect(() => render(<Probe />)).toThrow('MISSING_MESSAGE');
  expect(Object.keys(messages)).toEqual(['ko', 'en']);
});
