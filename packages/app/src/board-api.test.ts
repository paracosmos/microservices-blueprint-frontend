import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  authorLabel,
  BoardError,
  createPost,
  deletePost,
  fetchPosts,
  isNotFound,
  postHref,
} from './board-api';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('board api', () => {
  it('reads a page of posts through the BFF', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        json({ items: [], page: 1, size: 20, totalElements: 0 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const page = await fetchPosts(1);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/backend/api/v1/posts?page=1&size=20',
      undefined,
    );
    expect(page.page).toBe(1);
  });

  it('posts JSON and parses the created post', async () => {
    const created = {
      id: 'p1',
      authorId: 'u1',
      title: 't',
      content: 'c',
      createdAt: 1,
    };
    const fetchMock = vi.fn().mockResolvedValue(json(created, 201));
    vi.stubGlobal('fetch', fetchMock);

    await expect(createPost({ title: 't', content: 'c' })).resolves.toEqual(
      created,
    );
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: 'POST' });
  });

  it('keeps the status of a failed call', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 404 })),
    );
    const error = await deletePost('p1').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BoardError);
    expect(isNotFound(error)).toBe(true);
    expect(isNotFound(new Error('x'))).toBe(false);
  });

  it('builds links and labels', () => {
    expect(postHref('/posts', 'a/b')).toBe('/posts/a%2Fb');
    expect(authorLabel('0123456789')).toBe('member 01234567');
  });
});
