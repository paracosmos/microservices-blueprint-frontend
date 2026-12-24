#!/usr/bin/env node
// Implements the slice of the backend API the front ends use, with the same
// paths, payloads and RS256 tokens, plus a refresh endpoint and a role claim.
// The board follows the Rust board service: reads are public, writes need a
// member, and only the author deletes a post or a comment.
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

import {
  exportJWK,
  generateKeyPair,
  jwtVerify,
  SignJWT,
  createLocalJWKSet,
} from 'jose';

import { createAdminApi } from './admin.js';

const port = Number(process.env.MOCK_BACKEND_PORT ?? 4010);
// Uploaded profile photos come from an origin of their own, as from the user service's store.
const photoPort = Number(process.env.MOCK_PHOTO_PORT ?? port + 100);
const accessTtl = Number(process.env.MOCK_ACCESS_TTL_SECS ?? 900);
const REFRESH_TTL_SECS = 1_209_600;
const issuer = 'blueprint-auth';
const audience = 'blueprint';

const FOUNDED_AT = '2026-01-01T00:00:00Z';
const seeded = (id, nickname, more) => ({
  id,
  nickname,
  emailVerified: true,
  createdAt: FOUNDED_AT,
  ...more,
});
const users = new Map([
  ['kim@example.com', seeded('u-kim', 'kim')],
  ['admin@example.com', seeded('u-admin', 'admin', { role: 'admin' })],
  ['lee@example.com', seeded('u-lee', 'lee')],
  ['park@example.com', seeded('u-park', 'park')],
  // Only the admin tests suspend this one, so no other test loses its member.
  ['suspend@example.com', seeded('u-suspend', 'suspend')],
]);
// Test-only credential of the accounts above; members who sign up bring their own.
const knownSecret = 'correct-horse-battery';
const terms = [
  {
    id: 'terms-tos-1',
    kind: 'TOS',
    version: '1',
    translations: {
      en: {
        title: 'Terms of service',
        content: '1. Purpose\nThese terms set how the example service is used.',
      },
    },
    title: '이용약관',
    content: '1. 목적\n이 약관은 예제 서비스의 이용 조건을 정합니다.',
    contentUrl: null,
    required: true,
    effectiveAt: FOUNDED_AT,
    createdAt: FOUNDED_AT,
  },
  {
    id: 'terms-marketing-1',
    kind: 'MARKETING',
    version: '1',
    title: '마케팅 정보 수신',
    content: '새 소식을 이메일로 보냅니다.',
    contentUrl: null,
    required: false,
    effectiveAt: FOUNDED_AT,
    createdAt: FOUNDED_AT,
  },
];
const refreshTokens = new Map();
const pushSubscriptions = new Map();
// Notifications of every member, newest first.
const notifications = [];
const NOTIFICATIONS_MAX = 50;

const { publicKey, privateKey } = await generateKeyPair('RS256');
const jwks = {
  keys: [
    { ...(await exportJWK(publicKey)), kid: 'mock', alg: 'RS256', use: 'sig' },
  ],
};
const keys = createLocalJWKSet(jwks);

async function issueTokens(email) {
  const user = users.get(email);
  const accessToken = await new SignJWT(user.role ? { role: user.role } : {})
    .setProtectedHeader({ alg: 'RS256', kid: 'mock' })
    .setSubject(user.id)
    .setIssuer(issuer)
    .setAudience(audience)
    .setIssuedAt()
    .setJti(randomUUID())
    .setExpirationTime(`${accessTtl}s`)
    .sign(privateKey);
  const refreshToken = randomBytes(32).toString('base64url');
  refreshTokens.set(refreshToken, email);
  return {
    accessToken,
    tokenType: 'Bearer',
    expiresIn: accessTtl,
    refreshToken,
    refreshExpiresIn: REFRESH_TTL_SECS,
  };
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return null;
  }
}

function send(response, status, body) {
  response.writeHead(status, {
    'cache-control': 'no-store',
    ...(body ? { 'content-type': 'application/json' } : {}),
  });
  response.end(body ? JSON.stringify(body) : undefined);
}

const unauthorized = (response) =>
  send(response, 401, { title: 'Unauthorized', status: 401 });

const memberId = async (request) => {
  const token = request.headers.authorization?.replace(/^Bearer /, '');
  try {
    const { payload } = await jwtVerify(token ?? '', keys, {
      issuer,
      audience,
    });
    return payload.sub;
  } catch {
    return null;
  }
};

// Limits of the backends' sign-up.
const PASSWORD_MIN = 15;
const PASSWORD_MAX = 128;
const NICKNAME_MAX = 50;

/** The version of each kind that applies now. */
const termsInEffect = () => {
  const latest = new Map();
  for (const item of terms) {
    const at = Date.parse(item.effectiveAt);
    const shown = latest.get(item.kind);
    if (at <= Date.now() && (!shown || at > Date.parse(shown.effectiveAt)))
      latest.set(item.kind, item);
  }
  return [...latest.values()];
};

/** The terms in a language, or in the original where it has no translation. */
const termsIn = (locale) =>
  termsInEffect().map(({ translations, createdAt: _createdAt, ...item }) => {
    const translation = translations?.[locale];
    return { ...item, ...translation, locale: translation ? locale : 'ko' };
  });

const LOCALES = new Set(['ko', 'en']);

const acceptsTerms = (ids) => {
  const current = termsInEffect();
  return (
    Array.isArray(ids) &&
    new Set(ids).size === ids.length &&
    ids.every((id) => current.some((item) => item.id === id)) &&
    current.every((item) => !item.required || ids.includes(item.id))
  );
};

const signUp = async (request, response) => {
  const body = await readJson(request);
  const nickname = text(body?.nickname, NICKNAME_MAX);
  const length = typeof body?.password === 'string' ? body.password.length : 0;
  if (
    !body?.email?.includes('@') ||
    !nickname ||
    !LOCALES.has(body.locale ?? 'ko') ||
    length < PASSWORD_MIN ||
    length > PASSWORD_MAX ||
    !acceptsTerms(body.agreedTermsIds ?? [])
  ) {
    return send(response, 400, { title: 'Bad Request', status: 400 });
  }
  if (users.has(body.email)) {
    return send(response, 409, { title: 'Conflict', status: 409 });
  }
  const id = randomUUID();
  users.set(body.email, {
    id,
    nickname,
    locale: body.locale ?? 'ko',
    secret: body.password,
    createdAt: new Date().toISOString(),
  });
  return send(response, 201, { id, email: body.email, nickname });
};

// Codes the mock takes in a password reset. The right one leaves the password as it is, for the tests after it.
const RESET_CODE = 'AB12CD34';
const RESET_STATUS = new Map([
  [RESET_CODE, 204],
  ['C0NF11CT', 409],
  ['T00MANY0', 429],
]);

const passwordReset = async (request, response, step) => {
  const body = await readJson(request);
  if (!body?.email?.includes('@')) return send(response, 400, { status: 400 });
  if (step === 'request') return send(response, 202);
  const length = body.newPassword?.length ?? 0;
  const status =
    length < PASSWORD_MIN || length > PASSWORD_MAX
      ? 400
      : (RESET_STATUS.get(body.code) ?? 400);
  return send(response, status, status === 204 ? undefined : { status });
};

// Sends no mail: the token of a member's link is always "verify-<email>".
const verifyEmail = async (request, response, confirm) => {
  const sub = await memberId(request);
  if (!sub) return unauthorized(response);
  const [email, user] = [...users].find(([, u]) => u.id === sub);
  if (!confirm) return send(response, user.emailVerified ? 409 : 202);
  const body = await readJson(request);
  if (!user.emailVerified && body?.token !== `verify-${email}`) {
    return send(response, 400, { title: 'Bad Request', status: 400 });
  }
  user.emailVerified = true;
  return send(response, 204);
};

// A sign-in with this address is always refused for its rate.
const LIMITED_EMAIL = 'limited@example.com';

const posts = [];
const comments = new Map();
// Limits of the Rust board domain.
const TITLE_MAX = 200;
const CONTENT_MAX = 20_000;
const COMMENT_MAX = 2_000;
const DEFAULT_PAGE_SIZE = 20;
const SEARCH_WINDOW = 1_000;
const QUERY_MAX = 100;
const PAGE_MAX = 1_000;
const SIZE_MAX = 100;
const DAY_MS = 86_400_000;
const POST_PATH =
  /^\/api\/v1\/posts(?:\/([^/]+)(\/comments(?:\/([^/]+))?|\/like|\/reports)?)?$/;
const LIKED_PATH = '/api/v1/me/likes';
const LIKED_QUERY_MAX = 50;
// Members who liked each post, by post id.
const likes = new Map();
// Reports by post id, each { sub, reason, settled }.
const reports = new Map();
const REPORT_REASONS = new Set([
  'spam',
  'abuse',
  'sexual',
  'privacy',
  'illegal',
  'other',
]);
const HIDE_THRESHOLD = 3;

const paged = (all, url) => {
  const page = Number(url.searchParams.get('page') ?? 0);
  const size = Number(url.searchParams.get('size') ?? 0) || DEFAULT_PAGE_SIZE;
  return {
    items: all.slice(page * size, (page + 1) * size),
    page,
    size,
    totalElements: all.length,
  };
};

// The board's copy of member nicknames, as the backends keep it.
const nicknameOf = (sub) =>
  [...users.values()].find((user) => user.id === sub)?.nickname ?? null;

const text = (value, max) => {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed.length >= 1 && trimmed.length <= max ? trimmed : null;
};

/** Title and content of a post body, or null when either breaks a limit. */
const postText = (body) => {
  const title = text(body?.title, TITLE_MAX);
  const content = text(body?.content, CONTENT_MAX);
  return title && content ? { title, content } : null;
};

/** The photo the author shows, as the board's copy of the member has it. */
const photoUrlOf = (sub) =>
  avatarOf([...users.values()].find((user) => user.id === sub) ?? {})?.url ??
  null;

const createPost = async ({ request, response, sub }) => {
  const written = postText(await readJson(request));
  if (!written) return send(response, 400, { status: 400 });
  const created = {
    id: randomUUID(),
    authorId: sub,
    authorNickname: nicknameOf(sub),
    authorAvatarUrl: photoUrlOf(sub),
    ...written,
    createdAt: Date.now(),
    likeCount: 0,
  };
  posts.unshift(created);
  return send(response, 201, created);
};

const updatePost = async ({ request, response, sub, post }) => {
  if (post.authorId !== sub) return send(response, 403, { status: 403 });
  const written = postText(await readJson(request));
  if (!written) return send(response, 400, { status: 400 });
  return send(response, 200, Object.assign(post, written));
};

const addComment = async ({ request, response, sub, id, post }) => {
  const body = text((await readJson(request))?.body, COMMENT_MAX);
  if (!body) return send(response, 400, { status: 400 });
  const created = {
    id: randomUUID(),
    authorId: sub,
    authorNickname: nicknameOf(sub),
    authorAvatarUrl: photoUrlOf(sub),
    body,
    createdAt: Date.now(),
  };
  comments.set(id, [...(comments.get(id) ?? []), created]);
  if (post.authorId !== sub) {
    notifications.unshift({
      id: created.id,
      userId: post.authorId,
      kind: 'COMMENT_ON_POST',
      payload: { postId: id, commentId: created.id },
      createdAt: new Date().toISOString(),
      readAt: null,
    });
  }
  return send(response, 201, created);
};

const deleteComment = ({ response, sub, id, commentId }) => {
  const comment = (comments.get(id) ?? []).find(
    (item) => item.id === commentId && isShown(item),
  );
  if (!comment) return send(response, 404, { status: 404 });
  if (comment.authorId !== sub) return send(response, 403, { status: 403 });
  comment.deletedAt = Date.now();
  return send(response, 204);
};

/** Idempotent like or unlike; the count is the number of members who like it. */
const setLike = (response, sub, id, post, liked) => {
  const members = likes.get(id) ?? new Set();
  if (liked) members.add(sub);
  else members.delete(sub);
  likes.set(id, members);
  post.likeCount = members.size;
  return send(response, 204);
};

/** Keeps one report per member and hides the post once enough are open. */
const reportPost = async ({ request, response, sub, id, post }) => {
  const body = await readJson(request);
  if (!REPORT_REASONS.has(body?.reason))
    return send(response, 400, { status: 400 });
  if (post.authorId === sub) return send(response, 403, { status: 403 });
  const list = reports.get(id) ?? [];
  if (!list.some((report) => report.sub === sub)) {
    list.push({ sub, reason: body.reason, settled: false });
    reports.set(id, list);
    if (list.filter(({ settled }) => !settled).length >= HIDE_THRESHOLD)
      post.hiddenAt = Date.now();
  }
  return send(response, 204);
};

/** Which of the asked posts the member liked, in the order asked. */
const likedPosts = async (request, response, url) => {
  if (request.method !== 'GET') return send(response, 405, { status: 405 });
  const sub = await memberId(request);
  if (!sub) return unauthorized(response);
  const asked = [
    ...new Set((url.searchParams.get('postIds') ?? '').split(',')),
  ].filter(Boolean);
  if (asked.length === 0 || asked.length > LIKED_QUERY_MAX) {
    return send(response, 400, { title: 'Bad Request', status: 400 });
  }
  const postIds = asked.filter(
    (id) =>
      likes.get(id)?.has(sub) &&
      posts.some((post) => post.id === id && isShown(post)),
  );
  return send(response, 200, { postIds });
};

const deletePost = ({ response, sub, post }) => {
  if (post.authorId !== sub) return send(response, 403, { status: 403 });
  post.deletedAt = Date.now();
  return send(response, 204);
};

class BadQuery extends Error {}

/** Start of a UTC day in milliseconds, or null without a date. */
const dayStart = (raw) => {
  if (!raw) return null;
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? Date.parse(`${raw}T00:00:00Z`)
    : Number.NaN;
  if (
    raw === '9999-12-31' ||
    Number.isNaN(ms) ||
    !new Date(ms).toISOString().startsWith(raw)
  ) {
    throw new BadQuery('dates use YYYY-MM-DD');
  }
  return ms;
};

const checkPage = (url) => {
  for (const [name, max] of [
    ['page', PAGE_MAX],
    ['size', SIZE_MAX],
  ]) {
    const raw = url.searchParams.get(name) ?? '0';
    if (!/^\d+$/.test(raw) || Number(raw) > max)
      throw new BadQuery(`${name} must be between 0 and ${max}`);
  }
};

/** Whether the board still shows a post or comment. */
const isShown = ({ hiddenAt, deletedAt }) => !hiddenAt && !deletedAt;

/** Posts created on the days from `from` to `to`, both included. */
const inPeriod = (url) => {
  const from = dayStart(url.searchParams.get('from'));
  const to = dayStart(url.searchParams.get('to'));
  if (from !== null && to !== null && from > to)
    throw new BadQuery('from must not be after to');
  return posts.filter(
    ({ createdAt, ...post }) =>
      isShown(post) &&
      (from === null || createdAt >= from) &&
      (to === null || createdAt < to + DAY_MS),
  );
};

/** Answers 400 with the reason when the query is refused. */
const checked = (handler) => (context) => {
  try {
    return handler(context);
  } catch (error) {
    if (!(error instanceof BadQuery)) throw error;
    return send(context.response, 400, { status: 400, detail: error.message });
  }
};

const listPosts = checked(({ response, url }) => {
  const sort = url.searchParams.get('sort') || 'createdAt,desc';
  if (!['createdAt,desc', 'createdAt,asc'].includes(sort))
    throw new BadQuery(
      'sort must be <field>,asc or <field>,desc; fields: createdAt',
    );
  checkPage(url);
  const found = inPeriod(url);
  if (sort === 'createdAt,asc') found.reverse();
  return send(response, 200, paged(found, url));
});

const searchPosts = checked(({ response, url }) => {
  const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
  if (q.length < 1 || [...q].length > QUERY_MAX)
    throw new BadQuery(`q must be 1 to ${QUERY_MAX} characters`);
  checkPage(url);
  const found = inPeriod(url).filter((post) =>
    `${post.title} ${post.content}`.toLowerCase().includes(q),
  );
  const page = paged(found, url);
  if ((page.page + 1) * page.size > SEARCH_WINDOW)
    throw new BadQuery(`only the first ${SEARCH_WINDOW} results can be paged`);
  return send(response, 200, page);
});

// Keyed by method and resource: list, search, post or comments.
const boardHandlers = {
  'GET list': listPosts,
  'GET search': searchPosts,
  'POST list': createPost,
  'GET post': ({ response, post }) => send(response, 200, post),
  'PUT post': updatePost,
  'DELETE post': deletePost,
  'GET comments': ({ response, url, id }) =>
    send(response, 200, paged((comments.get(id) ?? []).filter(isShown), url)),
  'POST comments': addComment,
  'DELETE comment': deleteComment,
  'POST report': reportPost,
  'PUT like': ({ response, sub, id, post }) =>
    setLike(response, sub, id, post, true),
  'DELETE like': ({ response, sub, id, post }) =>
    setLike(response, sub, id, post, false),
};

const resourceOf = (id, commentPath, commentId) => {
  if (commentPath === '/like') return 'like';
  if (commentPath === '/reports') return 'report';
  if (commentId) return 'comment';
  if (!id) return 'list';
  if (id === 'search' && !commentPath) return 'search';
  return commentPath ? 'comments' : 'post';
};

const board = async (
  request,
  response,
  url,
  [, id, commentPath, commentId],
) => {
  const resource = resourceOf(id, commentPath, commentId);
  const handler = boardHandlers[`${request.method} ${resource}`];
  if (!handler) return send(response, 405, { status: 405 });
  if (resource === 'search') return handler({ response, url });
  const post = id ? posts.find((p) => p.id === id && isShown(p)) : undefined;
  if (id && !post)
    return send(response, 404, { title: 'Not Found', status: 404 });
  const sub = request.method === 'GET' ? null : await memberId(request);
  if (request.method !== 'GET' && !sub) return unauthorized(response);
  return handler({ request, response, url, sub, id, post, commentId });
};

// Files follow the presigned flow of both backends; /storage stands in for the
// object store the browser uploads to, so it answers CORS like one.
const files = new Map();
const FILE_MAX_BYTES = 10 * 1024 * 1024;
const FILE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/pdf',
]);
const UPLOAD_TTL_SECS = 300;
const FILE_PATH = /^\/api\/v1\/files\/(?:presign\/([^/]+)\/callback|([^/]+))$/;
const STORAGE_PATH = /^\/storage\/([^/]+)$/;
const STORAGE_CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, PUT',
  'access-control-allow-headers':
    'content-type, if-none-match, content-disposition',
};

const readBytes = async (request) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks);
};

const storageUrl = (id) => `http://localhost:${port}/storage/${id}`;

const fileView = (id, file) => ({
  fileId: id,
  fileName: file.fileName,
  mimeType: file.contentType,
  size: file.size,
  url: storageUrl(id),
});

const presignStatus = (body) => {
  const size = Number(body?.size);
  if (!body?.fileName || !(size > 0)) return 400;
  if (size > FILE_MAX_BYTES) return 413;
  return FILE_TYPES.has(body.contentType) ? 201 : 415;
};

const presign = async (request, response, sub) => {
  const body = await readJson(request);
  const status = presignStatus(body);
  if (status !== 201) return send(response, status, { status });
  const id = randomUUID();
  files.set(id, {
    owner: sub,
    fileName: body.fileName,
    contentType: body.contentType,
    size: Number(body.size),
    bytes: null,
    createdAt: Date.now(),
  });
  return send(response, 201, {
    fileId: id,
    uploadUrl: storageUrl(id),
    method: 'PUT',
    headers: { 'Content-Type': body.contentType, 'If-None-Match': '*' },
    expiresIn: UPLOAD_TTL_SECS,
    url: storageUrl(id),
  });
};

const ownFile = (id, sub) => {
  const file = files.get(id);
  return file?.owner === sub && !file.deletedAt ? file : null;
};

const fileApi = async (request, response, url) => {
  const sub = await memberId(request);
  if (!sub) return unauthorized(response);
  if (request.method === 'POST' && url.pathname === '/api/v1/files/presign') {
    return presign(request, response, sub);
  }
  const [, callbackId, fileId] = FILE_PATH.exec(url.pathname) ?? [];
  const file = ownFile(callbackId ?? fileId, sub);
  if (request.method === 'POST' && callbackId && file?.bytes) {
    file.confirmed = true;
    return send(response, 200, fileView(callbackId, file));
  }
  if (request.method === 'DELETE' && fileId && file) {
    file.bytes = null;
    file.deletedAt = Date.now();
    return send(response, 204);
  }
  return send(response, 404, { title: 'Not Found', status: 404 });
};

const storage = async (request, response, id) => {
  const file = files.get(id);
  if (request.method === 'PUT' && file && !file.bytes && !file.deletedAt) {
    file.bytes = await readBytes(request);
    response.writeHead(200, STORAGE_CORS);
    return response.end();
  }
  if (request.method === 'GET' && file?.bytes) {
    response.writeHead(200, {
      ...STORAGE_CORS,
      'content-type': file.contentType,
    });
    return response.end(file.bytes);
  }
  const status = request.method === 'OPTIONS' ? 204 : 404;
  response.writeHead(status, STORAGE_CORS);
  return response.end();
};

const PHOTO_MAX_BYTES = 512 * 1024;
const PHOTO_TYPES = new Set(['image/webp', 'image/jpeg']);

const avatarOf = (user) =>
  user.photo
    ? {
        url: `http://localhost:${photoPort}/avatars/${user.id}?v=${user.photo.version}`,
        source: 'upload',
      }
    : null;

const photoApi = async (request, response) => {
  const sub = await memberId(request);
  if (!sub) return unauthorized(response);
  const user = [...users.values()].find((u) => u.id === sub);
  if (request.method === 'DELETE') {
    user.photo = null;
    return send(response, 204);
  }
  if (request.method !== 'PUT') return send(response, 405, { status: 405 });
  const type = request.headers['content-type'];
  const bytes = await readBytes(request);
  if (bytes.length > PHOTO_MAX_BYTES)
    return send(response, 413, { status: 413 });
  if (!PHOTO_TYPES.has(type)) return send(response, 415, { status: 415 });
  user.photo = { type, bytes, version: Date.now() };
  return send(response, 200, avatarOf(user));
};

const photoStore = createServer((request, response) => {
  const { pathname } = new URL(request.url, `http://localhost:${photoPort}`);
  const photo = [...users.values()].find(
    (u) => pathname === `/avatars/${u.id}`,
  )?.photo;
  if (!photo) return send(response, 404, { status: 404 });
  response.writeHead(200, { 'content-type': photo.type });
  return response.end(photo.bytes);
});

const listNotifications = async (request, response) => {
  const sub = await memberId(request);
  if (!sub) return unauthorized(response);
  const own = notifications.filter(({ userId }) => userId === sub);
  return send(
    response,
    200,
    own.slice(0, NOTIFICATIONS_MAX).map(({ userId: _userId, ...item }) => item),
  );
};

const readNotifications = async (request, response) => {
  const sub = await memberId(request);
  if (!sub) return unauthorized(response);
  const ids = (await readJson(request))?.ids;
  if (
    !Array.isArray(ids) ||
    ids.length === 0 ||
    ids.length > NOTIFICATIONS_MAX
  ) {
    return send(response, 400, { title: 'Bad Request', status: 400 });
  }
  for (const item of notifications) {
    if (item.userId === sub && ids.includes(item.id))
      item.readAt ??= new Date().toISOString();
  }
  return send(response, 204);
};

const adminApi = createAdminApi({
  users,
  terms,
  posts,
  reports,
  comments,
  files,
  storageUrl,
  signOut: (email) => {
    for (const [token, owner] of refreshTokens)
      if (owner === email) refreshTokens.delete(token);
  },
});

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://localhost:${port}`);
  const route = `${request.method} ${url.pathname}`;

  if (route === 'GET /.well-known/jwks.json') return send(response, 200, jwks);
  if (route === 'GET /health') return send(response, 200, { status: 'ok' });

  if (route === 'POST /api/v1/auth/signin') {
    const body = await readJson(request);
    if (body?.email === LIMITED_EMAIL) {
      response.setHeader('retry-after', '1');
      return send(response, 429, { title: 'Too Many Requests', status: 429 });
    }
    const user = users.get(body?.email);
    if (
      !user ||
      user.withdrawnAt ||
      body.password !== (user.secret ?? knownSecret)
    ) {
      return send(response, 401, { title: 'Unauthorized', status: 401 });
    }
    if (user.suspendedAt) {
      return send(response, 403, {
        status: 403,
        detail: 'the account is suspended',
      });
    }
    return send(response, 200, await issueTokens(body.email));
  }

  if (route === 'POST /api/v1/auth/refresh') {
    const body = await readJson(request);
    const email = refreshTokens.get(body?.refreshToken);
    if (!email)
      return send(response, 401, { title: 'Unauthorized', status: 401 });
    refreshTokens.delete(body.refreshToken);
    return send(response, 200, await issueTokens(email));
  }

  if (route === 'POST /api/v1/auth/signout') {
    const body = await readJson(request);
    refreshTokens.delete(body?.refreshToken);
    return send(response, 204);
  }

  if (route === 'POST /api/v1/users') return signUp(request, response);
  if (route === 'POST /api/v1/users/password-reset/request') {
    return passwordReset(request, response, 'request');
  }
  if (route === 'POST /api/v1/users/password-reset/confirm') {
    return passwordReset(request, response, 'confirm');
  }
  if (route === 'GET /api/v1/terms') {
    const locale = url.searchParams.get('locale') ?? 'ko';
    return LOCALES.has(locale)
      ? send(response, 200, termsIn(locale))
      : send(response, 400, { title: 'Bad Request', status: 400 });
  }

  if (['GET /api/v1/users/me', 'PATCH /api/v1/users/me'].includes(route)) {
    const sub = await memberId(request);
    if (!sub) return unauthorized(response);
    const [email, user] = [...users].find(([, u]) => u.id === sub);
    if (request.method === 'PATCH') {
      const { locale } = (await readJson(request)) ?? {};
      if (!LOCALES.has(locale))
        return send(response, 400, { title: 'Bad Request', status: 400 });
      user.locale = locale;
    }
    return send(response, 200, {
      id: user.id,
      email,
      nickname: user.nickname,
      locale: user.locale ?? 'ko',
      avatar: avatarOf(user),
    });
  }

  if (url.pathname === '/api/v1/users/me/avatar') {
    return photoApi(request, response);
  }

  // Sign-in methods: password accounts only, no providers linked.
  if (route === 'GET /api/v1/auth/identities') {
    const sub = await memberId(request);
    if (!sub) return unauthorized(response);
    const user = [...users.values()].find((u) => u.id === sub);
    return send(response, 200, {
      password: true,
      emailVerified: user.emailVerified === true,
      providers: [],
      adminTotpRequired: false,
    });
  }

  // Every mock account has a password, so there is no local sign-in to add.
  if (
    route === 'POST /api/v1/auth/identities/local/code' ||
    route === 'POST /api/v1/auth/identities/local'
  ) {
    if (!(await memberId(request))) return unauthorized(response);
    return send(response, 409, { title: 'Conflict', status: 409 });
  }

  // Checks the password and leaves it as it is, for the tests after it.
  if (route === 'POST /api/v1/auth/password') {
    const sub = await memberId(request);
    if (!sub) return unauthorized(response);
    const body = await readJson(request);
    const user = [...users.values()].find((u) => u.id === sub);
    if (body?.currentPassword !== (user.secret ?? knownSecret)) {
      return send(response, 403, {
        type: 'urn:blueprint:problem:wrong-password',
        status: 403,
      });
    }
    const length = body.newPassword?.length ?? 0;
    if (length < PASSWORD_MIN || length > PASSWORD_MAX) {
      return send(response, 400, { status: 400 });
    }
    return send(response, 204);
  }

  if (route === 'POST /api/v1/users/me/email-verification') {
    return verifyEmail(request, response, false);
  }
  if (route === 'POST /api/v1/users/me/email-verification/confirm') {
    return verifyEmail(request, response, true);
  }

  if (route === 'GET /api/v1/users/me/notifications') {
    return listNotifications(request, response);
  }
  if (route === 'POST /api/v1/users/me/notifications/read') {
    return readNotifications(request, response);
  }

  // Web push: keeps the subscriptions; sends nothing.
  if (url.pathname.startsWith('/api/v1/users/me/push-subscriptions')) {
    const sub = await memberId(request);
    if (!sub) return unauthorized(response);
    if (route === 'POST /api/v1/users/me/push-subscriptions') {
      const body = await readJson(request);
      if (
        !body?.endpoint?.startsWith('https://') ||
        !body?.keys?.p256dh ||
        !body?.keys?.auth
      ) {
        return send(response, 400, { title: 'Bad Request', status: 400 });
      }
      pushSubscriptions.set(body.endpoint, sub);
      return send(response, 201);
    }
    if (route === 'DELETE /api/v1/users/me/push-subscriptions') {
      const endpoint = url.searchParams.get('endpoint');
      if (pushSubscriptions.get(endpoint) === sub)
        pushSubscriptions.delete(endpoint);
      return send(response, 204);
    }
  }

  const answer = await adminApi({
    method: request.method,
    url,
    actor: await memberId(request),
    readBody: () => readJson(request),
  });
  if (answer) return send(response, answer.status, answer.body);

  if (url.pathname.startsWith('/api/v1/files/')) {
    return fileApi(request, response, url);
  }
  const storagePath = STORAGE_PATH.exec(url.pathname);
  if (storagePath) return storage(request, response, storagePath[1]);

  if (url.pathname === LIKED_PATH) return likedPosts(request, response, url);
  const postPath = POST_PATH.exec(url.pathname);
  if (postPath) return board(request, response, url, postPath);

  send(response, 404, { title: 'Not Found', status: 404 });
});

photoStore.listen(photoPort);
server.listen(port, () => {
  console.warn(`mock backend on http://localhost:${port}`);
});
