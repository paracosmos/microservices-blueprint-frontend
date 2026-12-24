import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../../test/intl';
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
    if (url.includes('/me/likes')) {
      return Response.json({ postIds: [] });
    }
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

it("shows each author's own photo", async () => {
  // jsdom loads no images; these load at once.
  vi.stubGlobal(
    'Image',
    class {
      set onload(handler: () => void) {
        queueMicrotask(handler);
      }
    },
  );
  const photo = (name: string) => `https://photos.test/${name}`;
  vi.stubGlobal('fetch', async (url: string) =>
    Response.json(
      url.includes('/comments')
        ? {
            items: [
              { ...comment('c1', 'u-kim'), authorAvatarUrl: photo('kim') },
              { ...comment('c2', 'u-lee'), authorAvatarUrl: null },
            ],
            page: 0,
            size: 20,
            totalElements: 2,
          }
        : { ...post, authorAvatarUrl: photo('admin') },
    ),
  );
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <PostDetail
        id="p1"
        viewerId={null}
        signInHref="/signin"
        listHref="/posts"
      />
    </QueryClientProvider>,
  );
  await screen.findByText('By u-lee');
  await waitFor(() =>
    expect(
      [...container.querySelectorAll('img')].map((img) => img.src),
    ).toEqual([photo('admin'), photo('kim')]),
  );
});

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

describe('editing a post', () => {
  it.each([
    ['its author', 'u-admin', 1],
    ['another member', 'u-kim', 0],
    ['a visitor', null, 0],
  ])('is offered to its author only: %s', async (_name, viewerId, count) => {
    open(() => new Response(null, { status: 204 }), viewerId);
    await screen.findByText('By u-lee');
    const links = screen.queryAllByRole('link', { name: '게시글 수정' });
    expect(links.map((link) => link.getAttribute('href'))).toEqual(
      Array(count).fill('/posts/p1/edit'),
    );
  });
});

describe('reading a post', () => {
  const reads = async (viewerId: string | null) => {
    const sent: (string | null)[] = [];
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      if (url.includes('/me/likes')) {
        return Response.json({ postIds: [] });
      }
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

describe('liking a post', () => {
  const show = (
    like: (method: string) => Response | Promise<Response>,
    viewerId: string | null = 'u-kim',
    liked: string[] | Response = [],
  ) => {
    const sent: string[] = [];
    let mine = Array.isArray(liked) && liked.includes('p1');
    let count = 2;
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      if (url.includes('/me/likes')) {
        return Array.isArray(liked)
          ? Response.json({ postIds: mine ? ['p1'] : [] })
          : liked;
      }
      if (url.endsWith('/like')) {
        sent.push(`${init?.method} ${url}`);
        const response = await like(init?.method ?? 'GET');
        if (response.ok) {
          const next = init?.method === 'PUT';
          count += Number(next) - Number(mine);
          mine = next;
        }
        return response;
      }
      return Response.json(
        url.includes('/comments')
          ? { items: [], page: 0, size: 20, totalElements: 0 }
          : { ...post, likeCount: count },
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
    return sent;
  };

  const ready = async (name: string) => {
    const button = await screen.findByRole('button', { name });
    await waitFor(() => expect(button).toBeEnabled());
    return button;
  };

  it('counts the like at once and takes it back', async () => {
    const sent = show(() => new Response(null, { status: 204 }));
    const button = await ready('좋아요 2');
    expect(button).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(button);
    const pressed = await screen.findByRole('button', { name: '좋아요 3' });
    expect(pressed).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() =>
      expect(pressed).toHaveAttribute('aria-disabled', 'false'),
    );
    fireEvent.click(pressed);

    const released = await screen.findByRole('button', { name: '좋아요 2' });
    await waitFor(() =>
      expect(released).toHaveAttribute('aria-pressed', 'false'),
    );
    expect(sent).toEqual([
      'PUT /api/backend/api/v1/posts/p1/like',
      'DELETE /api/backend/api/v1/posts/p1/like',
    ]);
  });

  it('starts pressed when the member liked the post', async () => {
    show(() => new Response(null, { status: 204 }), 'u-kim', ['p1']);
    const button = await ready('좋아요 2');
    expect(button).toHaveAttribute('aria-pressed', 'true');
  });

  it('can still be pressed when the like state could not be read', async () => {
    const sent = show(
      () => new Response(null, { status: 204 }),
      'u-kim',
      new Response(null, { status: 401 }),
    );
    fireEvent.click(await ready('좋아요 2'));
    await screen.findByRole('button', { name: '좋아요 3' });
    expect(sent).toEqual(['PUT /api/backend/api/v1/posts/p1/like']);
  });

  it.each([
    [503, '지금은 좋아요를 반영할 수 없습니다. 잠시 뒤 다시 시도해 주세요.'],
    [429, '요청이 많습니다. 잠시 뒤 다시 시도해 주세요.'],
    [500, '좋아요를 반영하지 못했습니다.'],
  ])(
    'gives the like back when the call answers %i',
    async (status, message) => {
      show(() => new Response(null, { status }));
      fireEvent.click(await ready('좋아요 2'));

      expect(await screen.findByText(message)).toBeVisible();
      const after = screen.getByRole('button', { name: '좋아요 2' });
      expect(after).toHaveAttribute('aria-pressed', 'false');
    },
  );

  it('sends a visitor to sign in', async () => {
    const sent = show(() => new Response(null, { status: 204 }), null);
    const link = await screen.findByRole('link', {
      name: '좋아요 2, 로그인하고 좋아요 누르기',
    });
    expect(link).toHaveAttribute('href', '/signin');
    expect(sent).toEqual([]);
  });
});

describe('reporting a post', () => {
  it.each([
    ['its author', 'u-admin', 0, 0],
    ['another member', 'u-kim', 1, 0],
    ['a visitor', null, 0, 1],
  ])('is offered to %s', async (_name, viewerId, buttons, links) => {
    open(() => new Response(null, { status: 204 }), viewerId);
    await screen.findByText('By u-lee');
    expect(screen.queryAllByRole('button', { name: '신고' })).toHaveLength(
      buttons,
    );
    expect(
      screen.queryAllByRole('link', { name: '로그인하고 신고하기' }),
    ).toHaveLength(links);
  });
});
