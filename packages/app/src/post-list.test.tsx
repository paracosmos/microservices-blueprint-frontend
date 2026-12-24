import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderCommon as render } from '@blueprint/i18n/testing';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useSyncExternalStore } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PostList } from './post-list';

// Next passes a change of the address on later, so the tests do it by hand.
const address = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  let seen = '';
  return {
    seen: () => seen,
    sync: () => {
      seen = window.location.search;
      listeners.forEach((listener) => listener());
    },
    listen: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
});

vi.mock('next/navigation', () => ({
  useSearchParams: () =>
    new URLSearchParams(useSyncExternalStore(address.listen, address.seen)),
}));

const real = {
  pushState: window.history.pushState.bind(window.history),
  replaceState: window.history.replaceState.bind(window.history),
};
const push = vi.spyOn(window.history, 'pushState');
const replace = vi.spyOn(window.history, 'replaceState');
const visited = (spy: typeof push) => spy.mock.calls.map(([, , url]) => url);

const post = (n: number) => ({
  id: `p${n}`,
  authorId: 'u-kim',
  title: `Post ${n}`,
  content: 'c',
  createdAt: 0,
});

const page = (items: unknown[], totalElements: number) =>
  Response.json({ items, page: 0, size: 20, totalElements });

const stubFetch = (answer: (url: string) => Response | Promise<Response>) => {
  const fetchMock = vi.fn((url: string, _init?: RequestInit) =>
    Promise.resolve(answer(url)),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const requested = (fetchMock: ReturnType<typeof stubFetch>) =>
  fetchMock.mock.calls.map(([url]) => url.replace('/api/backend/api/v1', ''));

type ListProps = {
  basePath?: string;
  searchable?: boolean;
  signedIn?: boolean;
};

const listOf = (client: QueryClient, props: ListProps) => (
  <QueryClientProvider client={client}>
    <PostList signedIn={false} {...props} />
  </QueryClientProvider>
);

const renderList = (props: ListProps = {}, search = '') => {
  real.replaceState(null, '', `/posts?${search}`);
  address.sync();
  return render(listOf(new QueryClient(), props));
};

beforeEach(() => {
  push.mockImplementation((...args) => {
    real.pushState(...args);
    address.sync();
  });
  replace.mockImplementation((...args) => {
    real.replaceState(...args);
    address.sync();
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe('PostList', () => {
  it('marks the next read as a member once the page says so', async () => {
    const fetchMock = stubFetch(() => page([post(1)], 21));
    const viewer = () =>
      fetchMock.mock.calls.map(([, init]) =>
        new Headers(init?.headers).get('x-blueprint-viewer'),
      );
    real.replaceState(null, '', '/posts?');
    address.sync();
    const client = new QueryClient();
    const view = render(listOf(client, { basePath: '/posts' }));
    await screen.findByRole('link', { name: 'Post 1' });

    view.rerender(listOf(client, { basePath: '/posts', signedIn: true }));
    await userEvent.click(screen.getByRole('button', { name: '다음' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(viewer()).toEqual([null, 'member']);
  });

  it('shows the like count of each post', async () => {
    stubFetch(() => page([{ ...post(1), likeCount: 1200 }, post(2)], 2));

    renderList({ basePath: '/posts' });

    expect(await screen.findByText(/좋아요 1,200/)).toBeVisible();
    expect(screen.getByText(/좋아요 0/)).toBeVisible();
  });

  it('links each post and pages forward in the address', async () => {
    stubFetch((url) => page([post(url.includes('page=1') ? 21 : 1)], 21));

    renderList({ basePath: '/posts' });

    expect(await screen.findByRole('link', { name: 'Post 1' })).toHaveAttribute(
      'href',
      '/posts/p1',
    );
    await userEvent.click(screen.getByRole('button', { name: '다음' }));
    expect(await screen.findByRole('link', { name: 'Post 21' })).toBeVisible();
    expect(visited(push)).toEqual(['/posts?page=1']);
    expect(screen.getByRole('button', { name: '다음' })).toBeDisabled();
  });

  it('shows plain titles without a base path, and no search box where search is off', async () => {
    const fetchMock = stubFetch(() => page([post(1)], 1));

    renderList({}, 'q=cat');

    expect(await screen.findByText('Post 1')).toBeVisible();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByRole('search')).toBeNull();
    expect(requested(fetchMock)).toEqual([
      '/posts?page=0&size=20&sort=createdAt%2Cdesc',
    ]);
  });

  it('searches from the first page and hides the sort', async () => {
    const fetchMock = stubFetch(() => page([post(1)], 100));
    renderList({ searchable: true }, 'page=2');
    await screen.findByText('Post 1');

    await userEvent.type(screen.getByRole('searchbox'), 'cat{Enter}');

    expect(visited(push)).toEqual(['/posts?q=cat']);
    await waitFor(() =>
      expect(requested(fetchMock)).toContain(
        '/posts/search?page=0&size=20&q=cat',
      ),
    );
    expect(screen.queryByRole('combobox', { name: '정렬' })).toBeNull();
  });

  it('sorts and filters by date from the first page', async () => {
    const fetchMock = stubFetch(() => page([post(1)], 100));
    renderList({}, 'page=2');
    await screen.findByText('Post 1');

    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: '정렬' }),
      '오래된순',
    );
    await userEvent.type(screen.getByLabelText('시작일(UTC)'), '2026-01-01');
    await userEvent.click(screen.getByRole('button', { name: '기간 적용' }));

    await waitFor(() =>
      expect(requested(fetchMock).at(-1)).toBe(
        '/posts?page=0&size=20&from=2026-01-01&sort=createdAt%2Casc',
      ),
    );
  });

  it('asks nothing for a reversed period, and keeps the dates editable', () => {
    const fetchMock = stubFetch(() => page([], 0));

    renderList({}, 'from=2026-02-01&to=2026-01-01');

    expect(screen.getByRole('alert')).toHaveTextContent(
      '시작일이 종료일보다 늦습니다.',
    );
    expect(screen.getByLabelText('시작일(UTC)')).toHaveValue('2026-02-01');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['', '아직 게시글이 없습니다.'],
    ['from=2026-01-01', '조건에 맞는 게시글이 없습니다.'],
  ])('tells an empty board from an empty result (%s)', async (search, text) => {
    stubFetch(() => page([], 0));

    renderList({}, search);

    expect(await screen.findByText(text)).toBeVisible();
  });

  it.each([
    [429, '요청이 많습니다. 잠시 뒤 다시 시도해 주세요.', '다시 시도'],
    [503, '지금은 검색을 쓸 수 없습니다.', '검색어 지우기'],
  ])(
    'explains a %i at once, without retrying',
    async (status, text, action) => {
      const fetchMock = stubFetch((url) =>
        url.includes('/search')
          ? new Response(null, { status })
          : page([post(1)], 1),
      );

      renderList({ searchable: true }, 'q=cat');

      expect(await screen.findByText(text)).toBeVisible();
      expect(fetchMock).toHaveBeenCalledOnce();
      expect(screen.getByRole('button', { name: action })).toBeVisible();
    },
  );

  it('leaves the search when it is unavailable', async () => {
    stubFetch((url) =>
      url.includes('/search')
        ? new Response(null, { status: 503 })
        : page([post(1)], 1),
    );
    renderList({ searchable: true }, 'q=cat');

    await userEvent.click(
      await screen.findByRole('button', { name: '검색어 지우기' }),
    );

    expect(await screen.findByText('Post 1')).toBeVisible();
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });

  it('moves back from a page past the end without adding to the history', async () => {
    stubFetch((url) =>
      url.includes('page=5') ? page([], 21) : page([post(21)], 21),
    );

    renderList({}, 'page=5');

    expect(await screen.findByText('Post 21')).toBeVisible();
    expect(visited(replace)).toEqual(['/posts?page=1']);
    expect(push).not.toHaveBeenCalled();
  });

  it('does not correct the page by a count that may be old', async () => {
    let answer: (response: Response) => void = () => {};
    stubFetch((url) =>
      url.includes('page=3')
        ? new Promise((resolve) => {
            answer = resolve;
          })
        : page([post(1)], 1),
    );
    renderList();
    await screen.findByText('Post 1');

    act(() => window.history.pushState(null, '', '/posts?page=3'));
    expect(screen.getByText('Post 1')).toBeVisible();
    expect(replace).not.toHaveBeenCalled();
    await act(async () => answer(page([post(61)], 61)));

    expect(await screen.findByText('Post 61')).toBeVisible();
    expect(replace).not.toHaveBeenCalled();
  });

  it('keeps a change made before the address reached the screen', async () => {
    stubFetch(() => page([post(1)], 100));
    renderList({ searchable: true });
    await screen.findByText('Post 1');
    push.mockImplementation(real.pushState);

    await userEvent.type(screen.getByRole('searchbox'), 'cat{Enter}');
    await userEvent.type(screen.getByLabelText('시작일(UTC)'), '2026-01-01');
    await userEvent.click(screen.getByRole('button', { name: '기간 적용' }));

    expect(window.location.search).toBe('?q=cat&from=2026-01-01');
    act(address.sync);
  });

  it('keeps every condition while paging, and adds no entry for the same search', async () => {
    stubFetch(() => page([post(1)], 100));
    renderList({ searchable: true }, 'q=cat&from=2026-01-01&to=2026-01-31');
    await screen.findByText('Post 1');

    await userEvent.type(screen.getByRole('searchbox'), '{Enter}');
    await userEvent.click(screen.getByRole('button', { name: '다음' }));

    expect(visited(push)).toEqual([
      '/posts?q=cat&from=2026-01-01&to=2026-01-31&page=1',
    ]);
  });

  it('does not show old rows under new conditions', async () => {
    stubFetch((url) =>
      url.includes('/search')
        ? new Promise<Response>(() => {})
        : page([post(1)], 1),
    );
    renderList({ searchable: true });
    await screen.findByText('Post 1');
    expect(screen.getByRole('status')).toHaveTextContent('게시글 1개 · 1/1쪽');

    await userEvent.type(screen.getByRole('searchbox'), 'cat{Enter}');

    expect(screen.queryByText('Post 1')).toBeNull();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('ends a search at the last page the API serves', async () => {
    stubFetch(() => page([post(1)], 5000));

    renderList({ searchable: true }, 'q=cat&page=49');

    await screen.findByText('Post 1');
    expect(screen.getByRole('button', { name: '다음' })).toBeDisabled();
  });

  it('tells a list that is down from a search that is down', async () => {
    stubFetch(() => new Response(null, { status: 503 }));

    renderList({ searchable: true });

    expect(
      await screen.findByText('게시글을 불러오지 못했습니다.'),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeVisible();
  });
});
