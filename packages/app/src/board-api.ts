import {
  commentPageSchema,
  commentSchema,
  postPageSchema,
  postSchema,
  type NewComment,
  type NewPost,
} from '@blueprint/schema';
import type { z } from 'zod';

const BASE = '/api/backend/api/v1/posts';

export const PAGE_SIZE = 20;

/** Query keys of the board; removing or invalidating a prefix covers everything under it. */
export const boardKeys = {
  all: ['posts'],
  lists: () => [...boardKeys.all, 'list'],
  list: (page: number) => [...boardKeys.lists(), page],
  post: (id: string) => [...boardKeys.all, 'detail', id],
  comments: (id: string) => [...boardKeys.post(id), 'comments'],
};
const AUTHOR_LABEL_LENGTH = 8;
const NOT_FOUND = 404;

/** A failed board call, keeping the status so screens can tell "not found" from "sign in". */
export class BoardError extends Error {
  constructor(
    readonly status: number,
    what: string,
  ) {
    super(`${what} returned ${status}`);
    this.name = 'BoardError';
  }
}

const call = async <T extends z.ZodType>(
  what: string,
  url: string,
  schema: T,
  init?: RequestInit,
): Promise<z.infer<T>> => {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new BoardError(response.status, what);
  }
  return schema.parse(await response.json());
};

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export const fetchPosts = (page: number) =>
  call(
    'GET /api/v1/posts',
    `${BASE}?page=${page}&size=${PAGE_SIZE}`,
    postPageSchema,
  );

export const fetchPost = (id: string) =>
  call(
    'GET /api/v1/posts/{id}',
    `${BASE}/${encodeURIComponent(id)}`,
    postSchema,
  );

export const fetchComments = (id: string, page: number) =>
  call(
    'GET /api/v1/posts/{id}/comments',
    `${BASE}/${encodeURIComponent(id)}/comments?page=${page}&size=${PAGE_SIZE}`,
    commentPageSchema,
  );

export const createPost = (post: NewPost) =>
  call('POST /api/v1/posts', BASE, postSchema, json(post));

export const addComment = (id: string, comment: NewComment) =>
  call(
    'POST /api/v1/posts/{id}/comments',
    `${BASE}/${encodeURIComponent(id)}/comments`,
    commentSchema,
    json(comment),
  );

export const deletePost = async (id: string): Promise<void> => {
  const response = await fetch(`${BASE}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new BoardError(response.status, 'DELETE /api/v1/posts/{id}');
  }
};

/** Page of one post under the screen's base path. */
export const postHref = (basePath: string, id: string) =>
  `${basePath}/${encodeURIComponent(id)}`;

/** Whether the backend has no such resource. */
export const isNotFound = (error: unknown) =>
  error instanceof BoardError && error.status === NOT_FOUND;

/** Short, stable label for an author id; the board API returns ids, not names. */
export const authorLabel = (authorId: string) =>
  `member ${authorId.slice(0, AUTHOR_LABEL_LENGTH)}`;

const dateFormat = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

/** Dates show in UTC so the server and browser render the same text. */
export const formatDate = (ms: number) => `${dateFormat.format(ms)} UTC`;
