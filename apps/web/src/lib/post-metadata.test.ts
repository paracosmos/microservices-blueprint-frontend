import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const backend = vi.hoisted(() => ({
  readAsVisitor: vi.fn<() => Promise<Response>>(),
  publicOrigin: vi.fn<() => string | undefined>(),
}));
vi.mock('@blueprint/auth/next', () => backend);

const { postMetadata } = await import('./post-metadata');

const post = {
  id: 'p1',
  authorId: 'u-kim',
  title: 'Hello',
  content: '**Body** text',
  createdAt: 0,
};
const log = vi.spyOn(console, 'error');

beforeEach(() => {
  log.mockReset().mockImplementation(() => undefined);
  backend.publicOrigin.mockReturnValue(undefined);
});
afterEach(() => vi.clearAllMocks());

describe('postMetadata', () => {
  it('describes a post everyone may read', async () => {
    backend.readAsVisitor.mockResolvedValue(Response.json(post));
    expect(await postMetadata('p1')).toEqual({
      title: 'Hello | Blueprint',
      description: 'Body text',
      openGraph: {
        type: 'article',
        siteName: 'Blueprint',
        title: 'Hello',
        description: 'Body text',
        url: undefined,
        publishedTime: '1970-01-01T00:00:00.000Z',
      },
      twitter: { card: 'summary', title: 'Hello', description: 'Body text' },
    });
  });

  it('carries the address when the site origin is configured', async () => {
    backend.readAsVisitor.mockResolvedValue(Response.json(post));
    backend.publicOrigin.mockReturnValue('https://www.example.com');
    const url = 'https://www.example.com/posts/p1';
    expect(await postMetadata('p1')).toMatchObject({
      alternates: { canonical: url },
      openGraph: { url },
    });
  });

  it('leaves the description to the site when the post has no words', async () => {
    backend.readAsVisitor.mockResolvedValue(
      Response.json({ ...post, content: '![](https://example.com/a.png)' }),
    );
    expect(await postMetadata('p1')).not.toHaveProperty('description');
  });

  it('tells nothing about a hidden or deleted post', async () => {
    backend.readAsVisitor.mockResolvedValue(
      Response.json({ title: post.title }, { status: 404 }),
    );
    expect(await postMetadata('p1')).toEqual({});
    expect(log).not.toHaveBeenCalled();
  });

  it.each([
    ['a refusal', async () => new Response(null, { status: 429 })],
    ['an odd body', async () => Response.json({ id: 'p1' })],
    ['a timeout', async () => Promise.reject(new Error('timeout'))],
  ])('falls back to the defaults and logs %s', async (_name, answer) => {
    backend.readAsVisitor.mockImplementation(answer);
    expect(await postMetadata('p1')).toEqual({});
    expect(log).toHaveBeenCalledOnce();
  });
});
