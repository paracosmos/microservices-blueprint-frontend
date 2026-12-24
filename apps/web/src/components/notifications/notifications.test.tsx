import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../../test/intl';
import { MemberNotifications } from './member-notifications';
import { NotificationList } from './notification-list';
import { NotificationsLink } from './notifications-link';

const getSession = vi.hoisted(() => vi.fn());
vi.mock('@blueprint/auth/next', () => ({ getSession }));

const comment = (id: string, more: object = {}) => ({
  id,
  kind: 'COMMENT_ON_POST',
  payload: { postId: `p-${id}`, commentId: id },
  createdAt: '2026-12-24T03:00:00Z',
  readAt: null as string | null,
  ...more,
});
const READ = { readAt: '2026-12-24T04:00:00Z' };

/** Shows the header link and the list over a backend that keeps what was read. */
const open = (
  rows: ReturnType<typeof comment>[],
  { list = 200, read = 204 }: { list?: number; read?: number } = {},
) => {
  const sent = vi.fn();
  const status = { list, read };
  vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
    if (init?.method !== 'POST') {
      return status.list === 200
        ? Response.json(rows)
        : new Response(null, { status: status.list });
    }
    const { ids } = JSON.parse(String(init.body)) as { ids: string[] };
    sent(ids);
    if (status.read === 204) {
      rows = rows.map((row) =>
        ids.includes(row.id) ? { ...row, ...READ } : row,
      );
    }
    return new Response(null, { status: status.read });
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NotificationsLink memberId="u-kim" />
      <NotificationList memberId="u-kim" />
    </QueryClientProvider>,
  );
  // jsdom has no navigation; the link itself is checked by its address.
  document.addEventListener('click', stay);
  return { sent, status };
};
const stay = (event: Event) => event.preventDefault();

const bell = (name: string) => screen.findByRole('link', { name });
const items = () => screen.findAllByRole('listitem');

afterEach(() => {
  document.removeEventListener('click', stay);
  vi.unstubAllGlobals();
});

describe('the link in the header', () => {
  it('is there for members only', async () => {
    getSession.mockResolvedValue(null);
    expect(await MemberNotifications()).toBeNull();
    getSession.mockResolvedValue({ sub: 'u-kim' });
    expect((await MemberNotifications())?.props).toEqual({ memberId: 'u-kim' });
  });

  it('counts the unread ones', async () => {
    open([comment('a'), comment('b', READ), comment('c')]);
    const link = await bell('알림, 안 읽음 2개');
    expect(link).toHaveAttribute('href', '/notifications');
    expect(link).toHaveTextContent('2');
  });

  it('says there may be more when the whole list is unread', async () => {
    open(Array.from({ length: 50 }, (_, i) => comment(String(i))));
    expect(await bell('알림, 안 읽음 50+개')).toHaveTextContent('50+');
  });

  it('shows no number when nothing is unread', async () => {
    open([comment('a', READ)]);
    await items();
    expect(await bell('알림')).toHaveTextContent('');
  });
});

describe('the list', () => {
  it('never shows the list cached for another member', async () => {
    const queryClient = new QueryClient();
    const shown = (memberId: string) => (
      <QueryClientProvider client={queryClient}>
        <NotificationsLink memberId={memberId} />
        <NotificationList memberId={memberId} />
      </QueryClientProvider>
    );
    vi.stubGlobal('fetch', async () => Response.json([comment('a')]));
    const { rerender } = render(shown('u-kim'));
    await bell('알림, 안 읽음 1개');
    vi.stubGlobal('fetch', () => new Promise(() => {}));
    rerender(shown('u-lee'));
    expect(await bell('알림')).toBeVisible();
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  it('links a comment to its post and marks only the unread', async () => {
    open([comment('a'), comment('b', READ)]);
    const [first, second] = await items();
    expect(first).toHaveTextContent('안 읽음');
    expect(second).not.toHaveTextContent('안 읽음');
    expect(first?.querySelector('a')).toHaveAttribute('href', '/posts/p-a');
    expect(first).toHaveTextContent('내 글에 댓글이 달렸습니다.');
  });

  it.each([
    ['an unknown kind', { kind: 'SOMETHING_NEW' }],
    ['a payload it cannot read', { payload: null }],
  ])('shows %s without a link', async (_name, more) => {
    open([comment('a', more), comment('b')]);
    const [first, second] = await items();
    expect(first).toHaveTextContent('새 알림이 있습니다.');
    expect(first?.querySelector('a')).toBeNull();
    expect(second?.querySelector('a')).toHaveAttribute('href', '/posts/p-b');
  });

  it('marks one as read when it is opened, and only once', async () => {
    const { sent } = open([comment('a'), comment('b')]);
    const link = async () => (await items())[0]!.querySelector('a')!;
    fireEvent.click(await link());
    await bell('알림, 안 읽음 1개');
    fireEvent.click(await link());
    expect(sent).toHaveBeenCalledExactlyOnceWith(['a']);
  });

  it('marks all unread ones and keeps the focus in the list', async () => {
    const { sent } = open([comment('a'), comment('b', READ), comment('c')]);
    fireEvent.click(await screen.findByRole('button', { name: '모두 읽음' }));
    await bell('알림');
    expect(sent).toHaveBeenCalledExactlyOnceWith(['a', 'c']);
    expect(screen.queryByRole('button', { name: '모두 읽음' })).toBeNull();
    expect(screen.getByRole('list', { name: '알림' })).toHaveFocus();
  });

  it('says when marking all failed and keeps them unread', async () => {
    open([comment('a')], { read: 503 });
    fireEvent.click(await screen.findByRole('button', { name: '모두 읽음' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '읽음으로 표시하지 못했습니다.',
    );
    expect(await bell('알림, 안 읽음 1개')).toBeVisible();
  });

  it('says when there is nothing', async () => {
    open([]);
    expect(await screen.findByText('아직 알림이 없습니다.')).toBeVisible();
  });

  it('offers to read again after a failure, with the link still there', async () => {
    const { status } = open([comment('a')], { list: 403 });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '알림을 불러오지 못했습니다.',
    );
    expect(await bell('알림')).toBeVisible();
    status.list = 200;
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    await waitFor(async () => expect(await items()).toHaveLength(1));
  });
});
