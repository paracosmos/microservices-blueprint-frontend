import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

import { goToSignIn } from '@/lib/sign-in-redirect';

import {
  pageOf,
  refused,
  renderScreen,
  stubBackend,
} from '../../../test/backend';
import { visit } from '../../../test/navigation';
import { MemberList } from './member-list';
import { MemberSearchProvider } from './member-search';

vi.mock('@/lib/sign-in-redirect', () => ({ goToSignIn: vi.fn() }));

const SEARCH = 'POST /members/search';
const kim = {
  id: 'u-kim',
  email: 'kim@example.com',
  nickname: 'kim',
  role: null,
  status: 'suspended',
  emailVerified: true,
  createdAt: '2026-01-01T00:00:00Z',
};

const open = () =>
  renderScreen(
    <MemberSearchProvider>
      <MemberList />
    </MemberSearchProvider>,
  );

it('lists members with their status in words', async () => {
  visit('/members?status=suspended&q=ignored');
  const backend = stubBackend({ [SEARCH]: () => pageOf([kim]) });
  open();
  const row = within(await screen.findByRole('table', { name: '회원 목록' }));
  expect(row.getByRole('link', { name: 'kim' })).toHaveAttribute(
    'href',
    '/members/u-kim',
  );
  expect(row.getByText('정지')).toBeVisible();
  expect(backend.calls[0]?.body).toEqual({
    page: 0,
    size: 20,
    sort: 'createdAt,desc',
    status: 'suspended',
  });
});

it('keeps the search text out of every address and starts at the first page', async () => {
  visit('/members?page=1');
  const backend = stubBackend({ [SEARCH]: () => pageOf([kim], 30) });
  open();
  await screen.findByRole('table');
  await userEvent.type(
    screen.getByRole('searchbox', { name: '이메일·닉네임 검색' }),
    'kim@example.com{Enter}',
  );
  await waitFor(() =>
    expect(backend.calls.at(-1)?.body).toMatchObject({
      q: 'kim@example.com',
      page: 0,
    }),
  );
  expect(window.location.search).toBe('');
  // The new text never goes out with the page of the old one.
  expect(backend.calls).toHaveLength(2);
  expect(backend.calls.every(({ search }) => search === '')).toBe(true);
});

it('goes to sign-in when the session is over', async () => {
  visit('/members');
  stubBackend({ [SEARCH]: () => refused(401) });
  open();
  await waitFor(() => expect(goToSignIn).toHaveBeenCalled());
});
