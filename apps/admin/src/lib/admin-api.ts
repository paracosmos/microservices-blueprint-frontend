import {
  ApiError,
  call,
  json,
  request,
  retryList,
} from '@blueprint/app/api-error';
import { boardKeys, listParams, PAGE_SIZE } from '@blueprint/app/board-api';
import type { ListQuery } from '@blueprint/app/list-query';
import {
  adminCommentPageSchema,
  adminFilePageSchema,
  adminMemberPageSchema,
  adminMemberSchema,
  adminPostPageSchema,
  adminPostSchema,
  adminTermsPageSchema,
  adminTermsSchema,
  auditPageSchema,
  type NewPost,
  type NewTerms,
  type NewTermsTranslation,
} from '@blueprint/schema';
import type { QueryClient } from '@tanstack/react-query';

import { goToSignIn } from './sign-in-redirect';

const BASE = '/api/backend/api/v1/admin';
const UNAUTHORIZED = 401;

const ADMIN_KEY = ['admin'];

export const adminKeys = {
  members: (query: ListQuery) => [...ADMIN_KEY, 'members', query],
  member: (id: string) => [...ADMIN_KEY, 'member', id],
  terms: (query: ListQuery) => [...ADMIN_KEY, 'terms', query],
  /** Under the board's lists, so writing a post refreshes it too. */
  posts: (query: ListQuery) => [...boardKeys.lists(), 'admin', query],
  post: (id: string) => [...ADMIN_KEY, 'post', id],
  /** The read an edit form starts from; apart, so that no refresh takes the form away. */
  postEdit: (id: string) => ['admin-post-edit', id],
  comments: (query: ListQuery) => [...ADMIN_KEY, 'comments', query],
  files: (query: ListQuery) => [...ADMIN_KEY, 'files', query],
  audit: (log: AuditLogName, query: ListQuery) => [
    ...ADMIN_KEY,
    'audit',
    log,
    query,
  ],
};

/** How one item is read: coming back to the window must not take an open dialog away. */
export const ITEM_READS = {
  retry: retryList,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
};

/** Reads again whatever an administrator's change may have touched. */
export const refreshAdmin = (queryClient: QueryClient) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ADMIN_KEY }),
    queryClient.invalidateQueries({ queryKey: boardKeys.lists() }),
  ]);

/** The proxy answers a call without a session with 401; only pages are redirected by it. */
const signedIn = async <T>(answer: Promise<T>): Promise<T> => {
  try {
    return await answer;
  } catch (error) {
    if (error instanceof ApiError && error.status === UNAUTHORIZED) {
      goToSignIn();
    }
    throw error;
  }
};

const at = (path: string, id: string, action = '') =>
  `${BASE}/${path}/${encodeURIComponent(id)}${action}`;

const withFilters = (
  params: URLSearchParams,
  filters: ListQuery['filters'],
) => {
  for (const [name, value] of Object.entries(filters)) {
    params.set(name, value);
  }
  return params;
};

const contentParams = (query: ListQuery) => {
  const params = listParams(query);
  params.set('sort', query.sort);
  if (query.q) {
    params.set('q', query.q);
  }
  return withFilters(params, query.filters);
};

/** A POST, so that an email in the search text stays out of the access logs. */
export const searchMembers = ({
  q,
  from,
  to,
  sort,
  page,
  filters,
}: ListQuery) =>
  signedIn(
    call(
      'POST /api/v1/admin/members/search',
      `${BASE}/members/search`,
      adminMemberPageSchema,
      json({
        page,
        size: PAGE_SIZE,
        q: q || undefined,
        from: from || undefined,
        to: to || undefined,
        sort,
        ...filters,
      }),
    ),
  );

export const fetchMember = (id: string) =>
  signedIn(
    call(
      'GET /api/v1/admin/members/{id}',
      at('members', id),
      adminMemberSchema,
    ),
  );

export type MemberAction = 'suspend' | 'unsuspend' | 'withdraw';

export const changeMember = (
  id: string,
  action: MemberAction,
  reason: string,
) =>
  signedIn(
    request(
      `POST /api/v1/admin/members/{id}/${action}`,
      at('members', id, `/${action}`),
      json({ reason }),
    ),
  );

/** Versions of the terms, each with whether it was still to take effect when read. */
export const fetchTerms = async ({ page, filters }: ListQuery) => {
  const params = withFilters(
    new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) }),
    filters,
  );
  const found = await signedIn(
    call(
      'GET /api/v1/admin/terms',
      `${BASE}/terms?${params}`,
      adminTermsPageSchema,
    ),
  );
  const now = Date.now();
  return {
    ...found,
    items: found.items.map((terms) => ({
      ...terms,
      scheduled: Date.parse(terms.effectiveAt) > now,
    })),
  };
};

export const publishTerms = ({ contentUrl, effectiveAt, ...terms }: NewTerms) =>
  signedIn(
    call(
      'POST /api/v1/admin/terms',
      `${BASE}/terms`,
      adminTermsSchema,
      json({
        ...terms,
        contentUrl: contentUrl || undefined,
        // The browser's time zone decides what the local time means.
        effectiveAt: effectiveAt
          ? new Date(effectiveAt).toISOString()
          : undefined,
      }),
    ),
  );

/** Adds a translation to a published version. */
export const translateTerms = (id: string, translation: NewTermsTranslation) =>
  signedIn(
    request(
      'POST /api/v1/admin/terms/{id}/translations',
      at('terms', id, '/translations'),
      json(translation),
    ),
  );

export const fetchAdminPosts = (query: ListQuery) =>
  signedIn(
    call(
      'GET /api/v1/admin/posts',
      `${BASE}/posts?${contentParams(query)}`,
      adminPostPageSchema,
    ),
  );

export const fetchAdminPost = (id: string) =>
  signedIn(
    call('GET /api/v1/admin/posts/{id}', at('posts', id), adminPostSchema),
  );

/** Replaces the text of anyone's post, a hidden one included. */
export const updateAdminPost = (id: string, post: NewPost) =>
  signedIn(
    request('PUT /api/v1/admin/posts/{id}', at('posts', id), {
      ...json(post),
      method: 'PUT',
    }),
  );

export const setPostHidden = (id: string, hidden: boolean, reason: string) => {
  const action = hidden ? 'hide' : 'unhide';
  return signedIn(
    request(
      `POST /api/v1/admin/posts/{id}/${action}`,
      at('posts', id, `/${action}`),
      json({ reason }),
    ),
  );
};

/** Settles the open reports as unfounded and shows a post they hid. */
export const dismissReports = (id: string, reason: string) =>
  signedIn(
    request(
      'POST /api/v1/admin/posts/{id}/reports/dismiss',
      at('posts', id, '/reports/dismiss'),
      json({ reason }),
    ),
  );

export const fetchAdminComments = (query: ListQuery) =>
  signedIn(
    call(
      'GET /api/v1/admin/comments',
      `${BASE}/comments?${contentParams(query)}`,
      adminCommentPageSchema,
    ),
  );

export const fetchAdminFiles = (query: ListQuery) =>
  signedIn(
    call(
      'GET /api/v1/admin/files',
      `${BASE}/files?${contentParams(query)}`,
      adminFilePageSchema,
    ),
  );

export const removeContent = (
  kind: 'posts' | 'comments' | 'files',
  id: string,
) =>
  signedIn(
    request(`DELETE /api/v1/admin/${kind}/{id}`, at(kind, id), {
      method: 'DELETE',
    }),
  );

/** Each service keeps the log of its own changes. */
export type AuditLogName = 'members' | 'content';

export const fetchAudit = (log: AuditLogName, query: ListQuery) => {
  const { actorId, targetId, action } = query.filters;
  const params = listParams(query);
  for (const [name, value] of Object.entries({ actorId, targetId, action })) {
    if (value) {
      params.set(name, value);
    }
  }
  return signedIn(
    call(
      `GET /api/v1/admin/audit/${log}`,
      `${BASE}/audit/${log}?${params}`,
      auditPageSchema,
    ),
  );
};
