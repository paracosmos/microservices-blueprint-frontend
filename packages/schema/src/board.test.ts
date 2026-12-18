import { describe, expect, it } from 'vitest';

import {
  newCommentSchema,
  newPostSchema,
  POST_TITLE_MAX,
  postPageSchema,
} from './board';

describe('newPostSchema', () => {
  it('trims the input before checking it', () => {
    const result = newPostSchema.safeParse({ title: '  Hi  ', content: ' x ' });
    expect(result.data).toEqual({ title: 'Hi', content: 'x' });
  });

  it('rejects blank and overlong titles', () => {
    expect(
      newPostSchema.safeParse({ title: '   ', content: 'x' }).success,
    ).toBe(false);
    expect(
      newPostSchema.safeParse({
        title: 'a'.repeat(POST_TITLE_MAX + 1),
        content: 'x',
      }).success,
    ).toBe(false);
  });
});

describe('newCommentSchema', () => {
  it('needs a body', () => {
    expect(newCommentSchema.safeParse({ body: '' }).success).toBe(false);
  });
});

describe('postPageSchema', () => {
  it('reads a page of posts', () => {
    const page = postPageSchema.parse({
      items: [
        { id: 'p1', authorId: 'u1', title: 't', content: 'c', createdAt: 1 },
      ],
      page: 0,
      size: 20,
      totalElements: 1,
    });
    expect(page.items[0]?.title).toBe('t');
    expect(page.items[0]?.likeCount).toBe(0);
  });

  it('reads the like count when the backend sends it', () => {
    const page = postPageSchema.parse({
      items: [
        {
          id: 'p1',
          authorId: 'u1',
          title: 't',
          content: 'c',
          createdAt: 1,
          likeCount: 3,
        },
      ],
      page: 0,
      size: 20,
      totalElements: 1,
    });
    expect(page.items[0]?.likeCount).toBe(3);
  });
});
