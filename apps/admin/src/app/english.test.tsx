import { screen } from '@testing-library/react';
import { useTranslations } from 'next-intl';
import { expect, it, vi } from 'vitest';

import { pageOf, renderScreen, stubBackend } from '../../test/backend';
import { render } from '../../test/intl';
import { visit } from '../../test/navigation';
import { AppSidebar } from '@/components/app-sidebar';
import { AuditLog } from '@/components/audit/audit-log';
import { CommentList } from '@/components/comments/comment-list';
import { FileList } from '@/components/files/file-list';
import { MemberDetail } from '@/components/members/member-detail';
import { AdminPostList } from '@/components/posts/admin-post-list';
import { PostView } from '@/components/posts/post-view';
import { TermsForm } from '@/components/terms/terms-form';
import { TermsList } from '@/components/terms/terms-list';
import { SidebarProvider } from '@blueprint/ui/components/sidebar';

import ForbiddenPage from './forbidden/page';

const needsAdminTotp = vi.hoisted(() => vi.fn());
vi.mock('@blueprint/auth/next', () => ({ needsAdminTotp }));
vi.mock('next-intl/server', async () => {
  const { createServerIntl } = await import('@blueprint/i18n/testing');
  const { messages } = await import('../../test/intl');
  return createServerIntl(messages, 'en');
});

const HANGUL = /\p{Script=Hangul}/u;
const text = () => document.body.innerHTML;
const AT = '2026-01-01T00:00:00Z';

it('names the menu in English', () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  render(
    <SidebarProvider>
      <AppSidebar />
    </SidebarProvider>,
    { locale: 'en' },
  );
  expect(screen.getByRole('link', { name: 'Audit log' })).toBeInTheDocument();
  expect(text()).not.toMatch(HANGUL);
});

it.each([
  [
    'posts',
    'GET /posts',
    <AdminPostList key="posts" />,
    {
      id: 'p1',
      authorId: 'u1',
      authorNickname: 'kim',
      title: 'Hello',
      createdAt: 0,
      hiddenAt: null,
      deletedAt: null,
    },
    '1 post',
  ],
  [
    'comments',
    'GET /comments',
    <CommentList key="comments" />,
    {
      id: 'c1',
      postId: 'p1',
      authorId: 'u1',
      authorNickname: 'kim',
      body: 'First',
      createdAt: 0,
      deletedAt: null,
    },
    '1 comment',
  ],
  [
    'files',
    'GET /files',
    <FileList key="files" />,
    {
      id: 'f1',
      ownerId: null,
      fileName: 'cat.png',
      mimeType: 'image/png',
      size: 1536,
      status: 'pending',
      url: null,
      createdAt: null,
      deletedAt: null,
    },
    '1 file',
  ],
  [
    'terms',
    'GET /terms',
    <TermsList key="terms" />,
    {
      id: 't1',
      kind: 'TOS',
      version: '2',
      title: 'Terms',
      content: 'Text',
      contentUrl: null,
      required: true,
      effectiveAt: '2999-01-01T00:00:00Z',
      createdAt: AT,
    },
    '1 version',
  ],
  [
    'audit',
    'GET /audit/members',
    <AuditLog key="audit" />,
    {
      id: 'a1',
      actorId: 'u-admin',
      action: 'member.suspend',
      targetType: 'member',
      targetId: 'u1',
      detail: { reason: 'spam' },
      createdAt: AT,
    },
    '1 entry',
  ],
])('lists %s in English', async (path, route, list, row, count) => {
  visit(`/${path}`);
  stubBackend({ [route]: () => pageOf([row]) });
  renderScreen(list, 'en');
  expect(await screen.findByText(count, { exact: false })).toBeInTheDocument();
  expect(await screen.findByRole('table')).toBeInTheDocument();
  expect(text()).not.toMatch(HANGUL);
});

it('shows a member and the terms form in English', async () => {
  stubBackend({
    'GET /members/u1': () =>
      Response.json({
        id: 'u1',
        email: 'kim@example.com',
        nickname: 'kim',
        role: null,
        status: 'active',
        emailVerified: true,
        createdAt: AT,
        suspendedAt: null,
        withdrawnAt: null,
      }),
    'GET /audit/members': () => pageOf([]),
  });
  renderScreen(
    <>
      <MemberDetail id="u1" viewerId="u-admin" />
      <TermsForm />
    </>,
    'en',
  );
  expect(
    await screen.findByRole('button', { name: 'Close account' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Publish' })).toBeInTheDocument();
  expect(await screen.findByText('Nothing to show.')).toBeInTheDocument();
  expect(text()).not.toMatch(HANGUL);
});

it('shows a post in English', async () => {
  stubBackend({
    'GET /posts/p1': () =>
      Response.json({
        id: 'p1',
        authorId: 'u1',
        authorNickname: 'kim',
        title: 'Hello',
        content: 'Body',
        createdAt: 0,
        hiddenAt: 1,
        deletedAt: null,
      }),
  });
  renderScreen(<PostView id="p1" />, 'en');
  expect(
    await screen.findByRole('button', { name: 'Show again: Hello' }),
  ).toBeInTheDocument();
  expect(text()).not.toMatch(HANGUL);
});

it.each([
  [true, 'Two-step sign-in is required'],
  [false, 'No admin role'],
])('explains a refused entry in English: %s', async (totp, title) => {
  needsAdminTotp.mockResolvedValue(totp);
  renderScreen(await ForbiddenPage(), 'en');
  expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
  expect(text().replaceAll('한국어', '')).not.toMatch(HANGUL);
});

it('refuses a key that has no text', () => {
  const Probe = () => {
    const t = useTranslations('pages');
    // @ts-expect-error -- not in messages/ko.json
    return t('missing');
  };
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  expect(() => render(<Probe />)).toThrow('MISSING_MESSAGE');
});
