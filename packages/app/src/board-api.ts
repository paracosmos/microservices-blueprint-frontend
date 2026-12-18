import {
  FILE_MAX_BYTES,
  IMAGE_TYPES,
  presignedUploadSchema,
  storedFileSchema,
  commentPageSchema,
  commentSchema,
  likedPostsSchema,
  postPageSchema,
  postSchema,
  type NewComment,
  type NewPost,
} from '@blueprint/schema';
import type { RequestBody, board } from '@blueprint/api-contract';
import { idempotencyHeader, viewerInit } from '@blueprint/auth/client';
import { UploadError } from '@blueprint/editor/image-tool';

import { ApiError, call, json, request } from './api-error';
import type { ListQuery } from './list-query';

const BASE = '/api/backend/api/v1/posts';
const FILES = '/api/backend/api/v1/files';
const LIKES = '/api/backend/api/v1/me/likes';

export const PAGE_SIZE = 20;

/** Query keys of the board; removing or invalidating a prefix covers everything under it. */
export const boardKeys = {
  all: ['posts'],
  lists: () => [...boardKeys.all, 'list'],
  list: (query: ListQuery) => [...boardKeys.lists(), query],
  post: (id: string) => [...boardKeys.all, 'detail', id],
  comments: (id: string) => [...boardKeys.post(id), 'comments'],
  liked: (id: string) => [...boardKeys.post(id), 'liked'],
};
const AUTHOR_LABEL_LENGTH = 8;

type Paths = board.paths;
type NewPostBody = RequestBody<Paths['/api/v1/posts'], 'post'>;
type NewCommentBody = RequestBody<Paths['/api/v1/posts/{id}/comments'], 'post'>;

/** Page and dates of a list request. */
export const listParams = ({ page, from, to }: ListQuery) => {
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

/** `signedIn` keeps a member's read out of the CDN copy visitors share; likewise below. */
export const fetchPosts = (query: ListQuery, signedIn: boolean) => {
  const params = listParams(query);
  params.set('sort', query.sort);
  return call(
    'GET /api/v1/posts',
    `${BASE}?${params}`,
    postPageSchema,
    viewerInit(signedIn),
  );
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

export const fetchPost = (id: string, signedIn: boolean) =>
  call(
    'GET /api/v1/posts/{id}',
    `${BASE}/${encodeURIComponent(id)}`,
    postSchema,
    viewerInit(signedIn),
  );

export const fetchComments = (id: string, page: number, signedIn: boolean) =>
  call(
    'GET /api/v1/posts/{id}/comments',
    `${BASE}/${encodeURIComponent(id)}/comments?page=${page}&size=${PAGE_SIZE}`,
    commentPageSchema,
    viewerInit(signedIn),
  );

/** `idempotencyKey` stays the same for every retry of one submission (createSubmissionKey). */
export const createPost = (post: NewPost, idempotencyKey: string) =>
  call(
    'POST /api/v1/posts',
    BASE,
    postSchema,
    json(post satisfies NewPostBody, idempotencyHeader(idempotencyKey)),
  );

export const addComment = (
  id: string,
  comment: NewComment,
  idempotencyKey: string,
) =>
  call(
    'POST /api/v1/posts/{id}/comments',
    `${BASE}/${encodeURIComponent(id)}/comments`,
    commentSchema,
    json(comment satisfies NewCommentBody, idempotencyHeader(idempotencyKey)),
  );

export const deletePost = async (id: string): Promise<void> => {
  await request(
    'DELETE /api/v1/posts/{id}',
    `${BASE}/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
};

/** Deletes a comment; the backend refuses anyone but its author. */
export const deleteComment = async (
  postId: string,
  commentId: string,
): Promise<void> => {
  await request(
    'DELETE /api/v1/posts/{id}/comments/{commentId}',
    `${BASE}/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`,
    { method: 'DELETE' },
  );
};

/** Whether the member liked the post. */
export const fetchLiked = async (id: string): Promise<boolean> => {
  const liked = await call(
    'GET /api/v1/me/likes',
    `${LIKES}?${new URLSearchParams({ postIds: id })}`,
    likedPostsSchema,
  );
  return liked.postIds.includes(id);
};

/** Adds or takes back the member's like; repeating either changes nothing. */
export const setLiked = async (id: string, liked: boolean): Promise<void> => {
  const method = liked ? 'PUT' : 'DELETE';
  await request(
    `${method} /api/v1/posts/{id}/like`,
    `${BASE}/${encodeURIComponent(id)}/like`,
    { method },
  );
};

/** Page of one post under the screen's base path. */
export const postHref = (basePath: string, id: string) =>
  `${basePath}/${encodeURIComponent(id)}`;

/** The author's nickname, else a short, stable label from the author id. */
export const authorLabel = (authorId: string, nickname?: string | null) =>
  nickname ?? `회원 ${authorId.slice(0, AUTHOR_LABEL_LENGTH)}`;

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

const countFormat = new Intl.NumberFormat('ko-KR');

/** A count with digit grouping, as 1,200. */
export const formatCount = (n: number) => countFormat.format(n);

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
    throw new ApiError(stored.status, 'Upload to the store');
  }
  const confirmed = await call(
    'POST /api/v1/files/presign/{fileId}/callback',
    `${FILES}/presign/${encodeURIComponent(upload.fileId)}/callback`,
    storedFileSchema,
    { method: 'POST' },
  );
  return confirmed.url;
};
