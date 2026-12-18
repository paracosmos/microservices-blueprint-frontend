import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PostDetail } from './post-detail';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const post = {
  id: 'p1',
  authorId: 'u-admin',
  title: 'Hello',
  content: 'Body',
  createdAt: 0,
};
const comment = (id: string, authorId: string) => ({
  id,
  authorId,
  body: `By ${authorId}`,
  createdAt: 0,
});

const open = (remove: () => Response, viewerId: string | null = 'u-kim') => {
  let comments = [comment('c1', 'u-kim'), comment('c2', 'u-lee')];
  const removed = vi.fn();
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method === 'DELETE') {
      removed(url);
      const response = remove();
      if (response.ok) {
        comments = comments.slice(1);
      }
      return response;
    }
    return Response.json(
      url.includes('/comments')
        ? { items: comments, page: 0, size: 20, totalElements: 2 }
        : post,
    );
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PostDetail
        id="p1"
        viewerId={viewerId}
        signInHref="/signin"
        listHref="/posts"
      />
    </QueryClientProvider>,
  );
  return removed;
};

const confirmDelete = async () => {
  fireEvent.click(
    await screen.findByRole('button', { name: '댓글 삭제: By u-kim' }),
  );
  const dialog = within(await screen.findByRole('alertdialog'));
  fireEvent.click(dialog.getByRole('button', { name: '삭제' }));
};

afterEach(() => vi.unstubAllGlobals());

describe('deleting a comment', () => {
  it('is offered to its author only', async () => {
    const removed = open(() => new Response(null, { status: 204 }));
    await screen.findByText('By u-lee');
    expect(screen.getAllByRole('button', { name: /^댓글 삭제/ })).toHaveLength(
      1,
    );
    await confirmDelete();
    await waitFor(() =>
      expect(screen.queryByText('By u-kim')).not.toBeInTheDocument(),
    );
    expect(removed).toHaveBeenCalledWith(
      '/api/backend/api/v1/posts/p1/comments/c1',
    );
  });

  it('is not offered to a visitor', async () => {
    open(() => new Response(null, { status: 204 }), null);
    await screen.findByText('By u-lee');
    expect(
      screen.queryByRole('button', { name: /^댓글 삭제/ }),
    ).not.toBeInTheDocument();
  });

  it('says when it failed and keeps the comment', async () => {
    open(() => new Response(null, { status: 503 }));
    await confirmDelete();
    expect(
      await screen.findByText(
        '댓글을 삭제하지 못했습니다. 다시 시도해 주세요.',
      ),
    ).toBeVisible();
    expect(screen.getByText('By u-kim')).toBeVisible();
  });
});

describe('reading a post', () => {
  const reads = async (viewerId: string | null) => {
    const sent: (string | null)[] = [];
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      sent.push(new Headers(init?.headers).get('x-blueprint-viewer'));
      return Response.json(
        url.includes('/comments')
          ? { items: [], page: 0, size: 20, totalElements: 0 }
          : post,
      );
    });
    const view = render(
      <QueryClientProvider client={new QueryClient()}>
        <PostDetail
          id="p1"
          viewerId={viewerId}
          signInHref="/signin"
          listHref="/posts"
        />
      </QueryClientProvider>,
    );
    await screen.findByText('아직 댓글이 없습니다.');
    view.unmount();
    return sent;
  };

  it('marks the post and comment reads of a member only', async () => {
    expect(await reads('u-kim')).toEqual(['member', 'member']);
    expect(await reads(null)).toEqual([null, null]);
  });
});
