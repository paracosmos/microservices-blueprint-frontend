import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError, isNotFound, retryList } from './api-error';
import {
  createPost,
  deletePost,
  fetchComments,
  fetchLiked,
  fetchPost,
  fetchPosts,
  postHref,
  searchPosts,
  setLiked,
  updatePost,
  uploadImage,
} from './board-api';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

const query = {
  q: '',
  from: '',
  to: '',
  sort: 'createdAt,desc',
  page: 0,
  filters: {},
};

describe('board api', () => {
  it('reads a page of posts through the BFF', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        json({ items: [], page: 1, size: 20, totalElements: 0 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const page = await fetchPosts({ ...query, page: 1 }, false);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/backend/api/v1/posts?page=1&size=20&sort=createdAt%2Cdesc',
      undefined,
    );
    expect(page.page).toBe(1);
  });

  it('replaces a post without an idempotency key', async () => {
    const saved = { id: 'p/1', authorId: 'u', title: 't', content: 'c' };
    const fetchMock = vi
      .fn()
      .mockResolvedValue(json({ ...saved, createdAt: 0 }));
    vi.stubGlobal('fetch', fetchMock);

    await updatePost('p/1', { title: 't', content: 'c' });

    expect(fetchMock).toHaveBeenCalledWith('/api/backend/api/v1/posts/p%2F1', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 't', content: 'c' }),
    });
  });

  it('marks the reads of a member so the CDN keeps them apart', async () => {
    const fetchMock = vi.fn<
      (url: string, init?: RequestInit) => Promise<Response>
    >((url) =>
      Promise.resolve(
        json(
          url.endsWith('/p1')
            ? {
                id: 'p1',
                authorId: 'u1',
                title: 't',
                content: 'c',
                createdAt: 1,
              }
            : { items: [], page: 0, size: 20, totalElements: 0 },
        ),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const reads = (signedIn: boolean) => [
      fetchPosts(query, signedIn),
      fetchPost('p1', signedIn),
      fetchComments('p1', 0, signedIn),
    ];

    await Promise.all(reads(true));
    await Promise.all(reads(false));

    const inits = fetchMock.mock.calls.map(([, init]) => init);
    expect(inits.slice(0, 3)).toEqual(
      Array(3).fill({ headers: { 'x-blueprint-viewer': 'member' } }),
    );
    expect(inits.slice(3)).toEqual(Array(3).fill(undefined));
  });

  it('searches posts by text and dates, without the sort', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        json({ items: [], page: 0, size: 20, totalElements: 0 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await searchPosts({
      ...query,
      q: 'a&b',
      from: '2026-01-01',
      to: '2026-01-31',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/backend/api/v1/posts/search?page=0&size=20&from=2026-01-01&to=2026-01-31&q=a%26b',
      undefined,
    );
  });

  it('retries a list only when the failure may pass', () => {
    const failed = (status: number) => new ApiError(status, 'x');
    expect(retryList(0, failed(502))).toBe(true);
    expect(retryList(0, new TypeError('network'))).toBe(true);
    expect(retryList(3, failed(502))).toBe(false);
    for (const status of [400, 429, 503]) {
      expect(retryList(0, failed(status))).toBe(false);
    }
  });

  it('posts JSON and parses the created post', async () => {
    const created = {
      id: 'p1',
      authorId: 'u1',
      title: 't',
      content: 'c',
      createdAt: 1,
      likeCount: 0,
    };
    const fetchMock = vi.fn().mockResolvedValue(json(created, 201));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      createPost({ title: 't', content: 'c' }, 'k1'),
    ).resolves.toEqual(created);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: 'POST',
      headers: { 'idempotency-key': '"k1"' },
    });
  });

  it('keeps the status of a failed call', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 404 })),
    );
    const error = await deletePost('p1').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(isNotFound(error)).toBe(true);
    expect(isNotFound(new Error('x'))).toBe(false);
  });

  it('builds links', () => {
    expect(postHref('/posts', 'a/b')).toBe('/posts/a%2Fb');
  });
});

describe('uploadImage', () => {
  const presigned = {
    fileId: 'f1',
    uploadUrl: 'https://store.example.com/f1?sig=x',
    method: 'PUT',
    headers: { 'Content-Type': 'image/png', 'If-None-Match': '*' },
    expiresIn: 300,
    url: 'https://cdn.example.com/f1',
  };
  const png = (size = 3) =>
    new File([new Uint8Array(size)], 'a.png', { type: 'image/png' });

  it('presigns, uploads with every signed header, then confirms', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(presigned, 201))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(
        json({
          fileId: 'f1',
          fileName: 'a.png',
          mimeType: 'image/png',
          size: 3,
          url: 'https://cdn.example.com/f1',
        }),
      );
    vi.stubGlobal('fetch', fetchMock);
    const file = png();

    await expect(uploadImage(file)).resolves.toBe('https://cdn.example.com/f1');

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/backend/api/v1/files/presign',
      expect.objectContaining({
        body: JSON.stringify({
          fileName: 'a.png',
          contentType: 'image/png',
          size: 3,
        }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(2, presigned.uploadUrl, {
      method: 'PUT',
      headers: presigned.headers,
      body: file,
      redirect: 'error',
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      '/api/backend/api/v1/files/presign/f1/callback',
      { method: 'POST' },
    );
  });

  it('refuses other types and large files before calling the backend', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      uploadImage(new File(['x'], 'a.pdf', { type: 'application/pdf' })),
    ).rejects.toMatchObject({ reason: 'type' });
    await expect(uploadImage(png(10 * 1024 * 1024 + 1))).rejects.toMatchObject({
      reason: 'size',
      values: { maxMegabytes: 10 },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stops when the store refuses the upload', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(json(presigned, 201))
        .mockResolvedValueOnce(new Response(null, { status: 403 })),
    );

    await expect(uploadImage(png())).rejects.toBeInstanceOf(ApiError);
  });
});

describe('likes', () => {
  it('reads whether the member liked the post', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({ postIds: ['p 1'] }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await fetchLiked('p 1')).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/backend/api/v1/me/likes?postIds=p+1',
      undefined,
    );
  });

  it('is false when the post is not among the liked ones', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ postIds: [] })));

    expect(await fetchLiked('p1')).toBe(false);
  });

  it('puts and deletes the like of the post', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(new Response(null, { status: 204 })),
      );
    vi.stubGlobal('fetch', fetchMock);

    await setLiked('p1', true);
    await setLiked('p1', false);

    expect(fetchMock.mock.calls).toEqual([
      ['/api/backend/api/v1/posts/p1/like', { method: 'PUT' }],
      ['/api/backend/api/v1/posts/p1/like', { method: 'DELETE' }],
    ]);
  });

  it('throws the status of a busy post', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 503 })),
    );

    await expect(setLiked('p1', true)).rejects.toMatchObject({ status: 503 });
  });
});
