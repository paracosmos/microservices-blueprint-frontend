import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { goToSignIn } from '@/lib/sign-in-redirect';

import {
  done,
  pageOf,
  refused,
  renderScreen,
  stubBackend,
} from '../../../test/backend';
import { MemberDetail } from './member-detail';

vi.mock('@/lib/sign-in-redirect', () => ({ goToSignIn: vi.fn() }));

const SINCE = '2026-01-02T00:00:00Z';
const member = {
  id: 'u-kim',
  email: 'kim@example.com',
  nickname: 'kim',
  role: null as string | null,
  status: 'active',
  emailVerified: true,
  createdAt: '2026-01-01T00:00:00Z',
  suspendedAt: null as string | null,
  withdrawnAt: null as string | null,
};

const open = (
  change: Partial<typeof member> = {},
  suspend: () => Response | Promise<Response> = done,
  viewerId = 'u-admin',
) => {
  const backend = stubBackend({
    'GET /members/u-kim': () => Response.json({ ...member, ...change }),
    'GET /audit/members': () => pageOf([]),
    'POST /members/u-kim/suspend': suspend,
  });
  renderScreen(<MemberDetail id="u-kim" viewerId={viewerId} />);
  return backend;
};

const ACTIONS = ['정지', '정지 해제', '탈퇴'];
const shownActions = () =>
  ACTIONS.filter((name) => screen.queryByRole('button', { name }));

const askToSuspend = async (reason = ' spam ') => {
  await userEvent.click(await screen.findByRole('button', { name: '정지' }));
  const dialog = within(await screen.findByRole('alertdialog'));
  await userEvent.type(dialog.getByLabelText('사유'), reason);
  return dialog;
};

describe('MemberDetail', () => {
  it.each([
    ['active', {}, ['정지', '탈퇴']],
    [
      'suspended',
      { status: 'suspended', suspendedAt: SINCE },
      ['정지 해제', '탈퇴'],
    ],
    ['withdrawn', { status: 'withdrawn', withdrawnAt: SINCE }, []],
    [
      'withdrawn while suspended',
      { status: 'withdrawn', suspendedAt: SINCE, withdrawnAt: SINCE },
      ['정지 해제'],
    ],
    ['an administrator', { role: 'admin' }, []],
  ])('offers what can be done: %s', async (_name, change, actions) => {
    open(change);
    await screen.findByRole('heading', { name: 'kim' });
    expect(shownActions()).toEqual(actions);
  });

  it('offers nothing on the own account', async () => {
    open({}, done, 'u-kim');
    expect(
      await screen.findByText('자기 계정은 여기서 바꿀 수 없습니다.'),
    ).toBeVisible();
    expect(shownActions()).toEqual([]);
  });

  it.each([
    ['active', {}, '계속 막으려면 탈퇴시키지 말고 정지하세요.'],
    [
      'suspended',
      { status: 'suspended', suspendedAt: SINCE },
      '정지된 회원은 탈퇴 뒤 스스로 복구할 수 없습니다.',
    ],
  ])('says what withdrawing means: %s', async (_name, change, text) => {
    open(change);
    await userEvent.click(await screen.findByRole('button', { name: '탈퇴' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent(text);
  });

  it('needs a reason, sends it trimmed and reads the member again', async () => {
    const backend = open();
    await userEvent.click(await screen.findByRole('button', { name: '정지' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    const confirm = dialog.getByRole('button', { name: '정지' });
    expect(confirm).toBeDisabled();
    await userEvent.type(dialog.getByLabelText('사유'), '   ');
    expect(confirm).toBeDisabled();
    await userEvent.type(dialog.getByLabelText('사유'), 'spam ');
    await userEvent.click(confirm);

    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
    );
    expect(backend.of('POST /members/u-kim/suspend')[0]?.body).toEqual({
      reason: 'spam',
    });
    await waitFor(() =>
      expect(backend.of('GET /members/u-kim')).toHaveLength(2),
    );
    expect(backend.of('GET /audit/members')).toHaveLength(2);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'kim' })).toHaveFocus(),
    );
  });

  it('keeps the member and says so when reading again fails', async () => {
    let reads = 0;
    stubBackend({
      'GET /members/u-kim': () =>
        reads++ === 0 ? Response.json(member) : refused(403),
      'GET /audit/members': () => pageOf([]),
      'POST /members/u-kim/suspend': done,
    });
    renderScreen(<MemberDetail id="u-kim" viewerId="u-admin" />);
    const dialog = await askToSuspend();
    await userEvent.click(dialog.getByRole('button', { name: '정지' }));
    expect(
      await screen.findByText('관리자 권한이 없거나 해제되었습니다.'),
    ).toBeVisible();
    expect(screen.getByRole('heading', { name: 'kim' })).toBeVisible();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeVisible();
  });

  it('cannot be sent twice or closed while it runs', async () => {
    let answer = (_: Response) => {};
    open(
      {},
      () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    );
    const dialog = await askToSuspend();
    await userEvent.click(dialog.getByRole('button', { name: '정지' }));
    const confirm = dialog.getByRole('button', { name: '정지' });
    expect(confirm).toHaveAttribute('aria-busy', 'true');
    expect(confirm).toHaveAttribute('aria-disabled', 'true');
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('alertdialog')).toBeVisible();
    answer(done());
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
    );
  });

  it('closes with Escape and gives the focus back', async () => {
    open();
    await askToSuspend();
    await userEvent.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '정지' })).toHaveFocus(),
    );
  });

  it.each([
    [
      409,
      'an admin cannot change their own account here',
      '자기 계정은 여기서 바꿀 수 없습니다.',
    ],
    [409, 'revoke the admin role first', '관리자 권한을 먼저 해제해야 합니다.'],
    [
      409,
      'another change to this account is in progress, try again',
      '다른 변경을 처리하고 있습니다.',
    ],
    [409, 'something new', '지금 상태에서는 처리할 수 없습니다.'],
    [400, 'reason is too long', '입력한 값을 확인하세요. (reason is too long)'],
    [403, undefined, '관리자 권한이 없거나 해제되었습니다.'],
    [404, undefined, '대상이 없습니다. 목록을 새로 고치세요.'],
    [429, undefined, '요청이 많습니다.'],
    [503, undefined, '지금은 처리할 수 없습니다. 다시 시도해 주세요.'],
    [504, undefined, '처리됐는지 확인할 수 없습니다. 목록을 확인하세요.'],
  ])('explains a refusal: %i %s', async (status, detail, message) => {
    const backend = open({}, () => refused(status, detail));
    const dialog = await askToSuspend();
    await userEvent.click(dialog.getByRole('button', { name: '정지' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(message);
    expect(backend.of('POST /members/u-kim/suspend')).toHaveLength(1);

    // What really happened is read once the message has been seen.
    expect(backend.of('GET /members/u-kim')).toHaveLength(1);
    await userEvent.click(dialog.getByRole('button', { name: '취소' }));
    await waitFor(() =>
      expect(backend.of('GET /members/u-kim')).toHaveLength(2),
    );
  });

  it('goes to sign-in when a change finds the session over', async () => {
    open({}, () => refused(401));
    const dialog = await askToSuspend();
    await userEvent.click(dialog.getByRole('button', { name: '정지' }));
    await waitFor(() => expect(goToSignIn).toHaveBeenCalled());
  });

  it('says when there is no such member', async () => {
    stubBackend({ 'GET /members/u-kim': () => refused(404) });
    renderScreen(<MemberDetail id="u-kim" viewerId="u-admin" />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '대상이 없습니다.',
    );
  });
});
