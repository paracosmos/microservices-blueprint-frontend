import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useSyncExternalStore } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PostList } from './post-list';

// An address bar: push and replace change what `useSearchParams` reads.
const address = vi.hoisted(() => {
  let search = '';
  const listeners = new Set<() => void>();
  return {
    get: () => search,
    go: (url: string) => {
      search = url.split('?')[1] ?? '';
      listeners.forEach((listener) => listener());
    },
    listen: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
});
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/posts',
  useSearchParams: () =>
    new URLSearchParams(useSyncExternalStore(address.listen, address.get)),
}));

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
  const fetchMock = vi.fn((url: string) => Promise.resolve(answer(url)));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const requested = (fetchMock: ReturnType<typeof stubFetch>) =>
  fetchMock.mock.calls.map(([url]) => url.replace('/api/backend/api/v1', ''));

const renderList = (
  props: { basePath?: string; searchable?: boolean } = {},
  search = '',
) => {
  address.go(`/posts?${search}`);
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <PostList {...props} />
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  router.push.mockImplementation(address.go);
  router.replace.mockImplementation(address.go);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe('PostList', () => {
  it('links each post and pages forward in the address', async () => {
    stubFetch((url) => page([post(url.includes('page=1') ? 21 : 1)], 21));

    renderList({ basePath: '/posts' });

    expect(await screen.findByRole('link', { name: 'Post 1' })).toHaveAttribute(
      'href',
      '/posts/p1',
    );
    await userEvent.click(screen.getByRole('button', { name: '다음' }));
    expect(await screen.findByRole('link', { name: 'Post 21' })).toBeVisible();
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/posts?page=1');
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

    expect(router.push).toHaveBeenCalledExactlyOnceWith('/posts?q=cat');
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
  });

  it('moves back from a page past the end without adding to the history', async () => {
    stubFetch((url) =>
      url.includes('page=5') ? page([], 21) : page([post(21)], 21),
    );

    renderList({}, 'page=5');

    expect(await screen.findByText('Post 21')).toBeVisible();
    expect(router.replace).toHaveBeenCalledWith('/posts?page=1');
    expect(router.push).not.toHaveBeenCalled();
  });

  it('does not correct the page by the count of the conditions before', async () => {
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

    act(() => address.go('/posts?sort=createdAt,asc&page=3'));
    expect(screen.getByText('Post 1')).toBeVisible();
    expect(router.replace).not.toHaveBeenCalled();
    await act(async () => answer(page([post(61)], 61)));

    expect(await screen.findByText('Post 61')).toBeVisible();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
