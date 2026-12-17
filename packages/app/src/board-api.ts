import {
  FILE_MAX_BYTES,
  IMAGE_TYPES,
  presignedUploadSchema,
  storedFileSchema,
  commentPageSchema,
  commentSchema,
  postPageSchema,
  postSchema,
  type NewComment,
  type NewPost,
} from '@blueprint/schema';
import { UploadError } from '@blueprint/editor/image-tool';
import type { z } from 'zod';

import type { ListQuery } from './list-query';

const BASE = '/api/backend/api/v1/posts';
const FILES = '/api/backend/api/v1/files';

export const PAGE_SIZE = 20;

/** Query keys of the board; removing or invalidating a prefix covers everything under it. */
export const boardKeys = {
  all: ['posts'],
  lists: () => [...boardKeys.all, 'list'],
  list: (query: ListQuery) => [...boardKeys.lists(), query],
  post: (id: string) => [...boardKeys.all, 'detail', id],
  comments: (id: string) => [...boardKeys.post(id), 'comments'],
};
const AUTHOR_LABEL_LENGTH = 8;
const NOT_FOUND = 404;
const TOO_MANY_REQUESTS = 429;
const SERVER_ERROR = 500;
const UNAVAILABLE = 503;
const MAX_RETRIES = 3;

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

const listParams = ({ page, from, to }: ListQuery) => {
  const params = new URLSearchParams({
    page: String(page),
    size: String(PAGE_SIZE),
  });
  if (from) {
    params.set('from', from);
  }
  if (to) {
    params.set('to', to);
  }
  return params;
};

export const fetchPosts = (query: ListQuery) => {
  const params = listParams(query);
  params.set('sort', query.sort);
  return call('GET /api/v1/posts', `${BASE}?${params}`, postPageSchema);
};

/** Best match first, so the sort is not sent. */
export const searchPosts = (query: ListQuery) => {
  const params = listParams(query);
  params.set('q', query.q);
  return call(
    'GET /api/v1/posts/search',
    `${BASE}/search?${params}`,
    postPageSchema,
  );
};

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

/** Whether the edge's rate limit refused the call. */
export const isRateLimited = (error: unknown) =>
  error instanceof BoardError && error.status === TOO_MANY_REQUESTS;

/** Whether the backend does not offer this now, as search without its engine. */
export const isUnavailable = (error: unknown) =>
  error instanceof BoardError && error.status === UNAVAILABLE;

/** Retries what may pass on its own; a refusal or a limit would only repeat. */
export const retryList = (failures: number, error: Error) =>
  failures < MAX_RETRIES &&
  !isUnavailable(error) &&
  !(error instanceof BoardError && error.status < SERVER_ERROR);

/** The author's nickname, else a short, stable label from the author id. */
export const authorLabel = (authorId: string, nickname?: string | null) =>
  nickname ?? `회원 ${authorId.slice(0, AUTHOR_LABEL_LENGTH)}`;

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

/** Dates show in UTC so the server and browser render the same text. */
export const formatDate = (ms: number) => `${dateFormat.format(ms)} UTC`;

const checkImage = (file: File) => {
  if (!IMAGE_TYPES.includes(file.type)) {
    throw new UploadError('PNG, JPEG, GIF, WebP 이미지를 선택해 주세요.');
  }
  if (file.size > FILE_MAX_BYTES) {
    throw new UploadError('10MB 이하 이미지를 선택해 주세요.');
  }
};

/** Resolves to the URL the uploaded image is served from. */
export const uploadImage = async (file: File): Promise<string> => {
  checkImage(file);
  const upload = await call(
    'POST /api/v1/files/presign',
    `${FILES}/presign`,
    presignedUploadSchema,
    json({ fileName: file.name, contentType: file.type, size: file.size }),
  );
  const stored = await fetch(upload.uploadUrl, {
    method: upload.method,
    headers: upload.headers,
    body: file,
    redirect: 'error',
  });
  if (!stored.ok) {
    throw new BoardError(stored.status, 'Upload to the store');
  }
  const confirmed = await call(
    'POST /api/v1/files/presign/{fileId}/callback',
    `${FILES}/presign/${encodeURIComponent(upload.fileId)}/callback`,
    storedFileSchema,
    { method: 'POST' },
  );
  return confirmed.url;
};
