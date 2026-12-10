import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PostList } from './post-list';

const post = (n: number) => ({
  id: `p${n}`,
  authorId: 'u-kim',
  title: `Post ${n}`,
  content: 'c',
  createdAt: 0,
});

const renderList = (basePath?: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PostList basePath={basePath} />
    </QueryClientProvider>,
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PostList', () => {
  it('links each post and pages forward', async () => {
    const fetchMock = vi.fn((url: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            items: [post(url.includes('page=1') ? 21 : 1)],
            page: url.includes('page=1') ? 1 : 0,
            size: 20,
            totalElements: 21,
          }),
        ),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderList('/posts');

    expect(await screen.findByRole('link', { name: 'Post 1' })).toHaveAttribute(
      'href',
      '/posts/p1',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('link', { name: 'Post 21' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('shows plain titles without a base path', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            items: [post(1)],
            page: 0,
            size: 20,
            totalElements: 1,
          }),
        ),
      ),
    );

    renderList();

    expect(await screen.findByText('Post 1')).toBeVisible();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
