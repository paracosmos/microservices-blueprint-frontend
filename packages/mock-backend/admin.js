// The admin API of both backends: the role check, the state rules with their
// 409s, and an audit log per service.
import { randomUUID } from 'node:crypto';

const ADMIN_PATH =
  /^\/api\/v1\/admin\/(members|terms|posts|comments|files|audit)(?:\/([^/]+))?(?:\/([^/]+|reports\/dismiss))?$/;
const REASON_MAX = 500;
const PAGE_MAX = 1_000;
const DEFAULT_PAGE_SIZE = 20;
const DAY_MS = 86_400_000;

class Refusal extends Error {
  constructor(status, detail) {
    super(detail);
    this.status = status;
  }
}

const conflict = (detail) => new Refusal(409, detail);
const notFound = () => new Refusal(404, 'not found');

const memberStatus = (user) => {
  if (user.withdrawnAt) return 'withdrawn';
  return user.suspendedAt ? 'suspended' : 'active';
};

const contentStatus = (row) => {
  if (row.deletedAt) return 'deleted';
  return row.hiddenAt ? 'hidden' : 'visible';
};

const fileStatus = (file) => {
  if (file.deletedAt) return 'deleted';
  return file.confirmed ? 'active' : 'pending';
};

const reasonOf = (body) => {
  const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
  if (!reason || [...reason].length > REASON_MAX)
    throw new Refusal(400, `reason must be 1 to ${REASON_MAX} characters`);
  return reason;
};

/** Rows that pass every filter given, in order and cut to a page. */
const select = (rows, query, { matches = {}, text }) => {
  const page = Number(query.page ?? 0);
  if (!Number.isInteger(page) || page < 0 || page > PAGE_MAX)
    throw new Refusal(400, `page must be between 0 and ${PAGE_MAX}`);
  const size = Number(query.size ?? 0) || DEFAULT_PAGE_SIZE;
  const from = query.from ? Date.parse(`${query.from}T00:00:00Z`) : -Infinity;
  const to = query.to ? Date.parse(`${query.to}T00:00:00Z`) + DAY_MS : Infinity;
  const q = (query.q ?? '').trim().toLowerCase();
  const at = (row) => new Date(row.createdAt ?? 0).getTime();
  const found = rows.filter(
    (row) =>
      at(row) >= from &&
      at(row) < to &&
      (!q || text(row).toLowerCase().includes(q)) &&
      Object.entries(matches).every(
        ([name, read]) => !query[name] || read(row) === query[name],
      ),
  );
  const order = query.sort === 'createdAt,asc' ? 1 : -1;
  // Rows of the same moment keep the order they were added in.
  const sorted = found
    .map((row, index) => ({ row, index }))
    .sort((a, b) => order * (at(a.row) - at(b.row) || a.index - b.index))
    .map(({ row }) => row);
  return {
    items: sorted.slice(page * size, (page + 1) * size),
    page,
    size,
    totalElements: found.length,
  };
};

const mapItems = (page, view) => ({ ...page, items: page.items.map(view) });

/**
 * @param store the state of the mock: `users` by email, `terms`, `posts` newest
 * first, `comments` and `reports` by post id, `files` by id, and `signOut(email)`.
 */
export const createAdminApi = ({
  users,
  terms,
  posts,
  reports,
  comments,
  files,
  signOut,
  storageUrl,
}) => {
  const logs = { members: [], content: [] };

  const record = (log, actorId, action, targetId, detail) =>
    logs[log].push({
      id: randomUUID(),
      actorId,
      action,
      targetType: action.split('.')[0],
      targetId,
      detail,
      createdAt: new Date().toISOString(),
    });

  const memberView = ([email, user]) => ({
    id: user.id,
    email,
    nickname: user.nickname,
    role: user.role ?? null,
    status: memberStatus(user),
    emailVerified: user.emailVerified === true,
    createdAt: user.createdAt,
    suspendedAt: user.suspendedAt ?? null,
    withdrawnAt: user.withdrawnAt ?? null,
  });

  const memberOf = (id) => {
    const found = [...users].find(([, user]) => user.id === id);
    if (!found) throw notFound();
    return found;
  };

  const changeMember = ({ id, action, actor, body }) => {
    const reason = reasonOf(body);
    const [email, user] = memberOf(id);
    if (id === actor)
      throw conflict('an admin cannot change their own account here');
    if (action !== 'unsuspend') {
      if (user.withdrawnAt) throw notFound();
      if (user.role === 'admin') throw conflict('revoke the admin role first');
    }
    const now = new Date().toISOString();
    const change = {
      suspend: () => !user.suspendedAt && (user.suspendedAt = now),
      unsuspend: () => user.suspendedAt && delete user.suspendedAt,
      withdraw: () => (user.withdrawnAt = now),
    }[action];
    if (!change) throw notFound();
    // Repeating a change that is already made leaves no second entry.
    if (change()) record('members', actor, `member.${action}`, id, { reason });
    if (action !== 'unsuspend') signOut(email);
    return { status: 204 };
  };

  const publishTerms = ({ actor, body }) => {
    const effectiveAt = body.effectiveAt ?? new Date().toISOString();
    const same = terms.filter((item) => item.kind === body.kind);
    if (same.some((item) => item.version === body.version))
      throw conflict('this version already exists');
    if (
      same.some(
        (item) => Date.parse(item.effectiveAt) === Date.parse(effectiveAt),
      )
    )
      throw conflict('another version takes effect at that time');
    const { kind, version, title, content, contentUrl = null, required } = body;
    const created = {
      id: randomUUID(),
      kind,
      version,
      title,
      content,
      contentUrl,
      required,
      effectiveAt,
      createdAt: new Date().toISOString(),
    };
    terms.push(created);
    record('members', actor, 'terms.publish', created.id, { kind, version });
    return { status: 201, body: termsView(created) };
  };

  const termsView = ({ translations = {}, ...item }) => ({
    ...item,
    translations: Object.keys(translations),
  });

  const translateTerms = ({ id, action, actor, body }) => {
    const item = terms.find((version) => version.id === id);
    if (!item || action !== 'translations') throw notFound();
    const { locale, title, content } = body;
    if (locale !== 'en' || !title?.trim() || !content?.trim())
      throw new Refusal(400, 'invalid translation');
    item.translations ??= {};
    if (item.translations[locale])
      throw conflict('this translation already exists');
    item.translations[locale] = { title, content };
    record('members', actor, 'terms.translate', id, { locale });
    const createdAt = new Date().toISOString();
    return {
      status: 201,
      body: { termsId: id, locale, title, content, createdAt },
    };
  };

  const listTerms = ({ query }) => {
    const page = select(terms, query, { matches: { kind: (t) => t.kind } });
    return {
      status: 200,
      body: {
        ...page,
        items: page.items
          .toSorted(
            (a, b) => Date.parse(b.effectiveAt) - Date.parse(a.effectiveAt),
          )
          .map(termsView),
      },
    };
  };

  const postOf = (id) => {
    const post = posts.find((item) => item.id === id);
    if (!post) throw notFound();
    return post;
  };

  const openReports = ({ id, deletedAt }) =>
    deletedAt ? [] : (reports.get(id) ?? []).filter(({ settled }) => !settled);

  const summaryOf = ({ content: _content, ...post }) => ({
    ...post,
    openReports: openReports(post).length,
  });

  const detailOf = (post) => {
    const open = openReports(post);
    const counts = Map.groupBy(open, ({ reason }) => reason);
    return {
      ...post,
      openReports: open.length,
      reportReasons: [...counts]
        .map(([reason, given]) => ({
          reason,
          count: given.length,
        }))
        .sort((a, b) => b.count - a.count || (a.reason < b.reason ? -1 : 1)),
    };
  };

  const DECISIONS = {
    hide: 'post.hide',
    unhide: 'post.unhide',
    'reports/dismiss': 'post.dismiss_reports',
  };

  /** Hides or shows a post and settles its open reports. */
  const decide = ({ id, action, actor, body }) => {
    const reason = reasonOf(body);
    const post = postOf(id);
    if (post.deletedAt || !DECISIONS[action]) throw notFound();
    const isHidden = Boolean(post.hiddenAt);
    if (action === 'unhide' && !isHidden) return { status: 204 };
    const open = openReports(post);
    const hide = action === 'hide';
    const moves =
      hide !== isHidden && (open.length > 0 || action !== 'reports/dismiss');
    if (!moves && open.length === 0) return { status: 204 };
    for (const report of open) report.settled = true;
    if (moves && hide) post.hiddenAt = Date.now();
    if (moves && !hide) delete post.hiddenAt;
    record('content', actor, DECISIONS[action], id, {
      reason,
      ...(open.length > 0 && { reports: open.length }),
    });
    return { status: 204 };
  };

  const editPost = ({ id, actor, body }) => {
    const text = { title: body?.title?.trim(), content: body?.content?.trim() };
    if (!text.title || !text.content) throw new Refusal(400, 'invalid post');
    const post = postOf(id);
    if (post.deletedAt) throw notFound();
    const changed = Object.keys(text).filter((key) => post[key] !== text[key]);
    if (changed.length > 0) {
      Object.assign(post, text);
      record('content', actor, 'post.edit', id, {
        authorId: post.authorId,
        changed,
      });
    }
    return { status: 204 };
  };

  const deletePost = ({ id, actor }) => {
    const post = postOf(id);
    if (post.deletedAt) throw notFound();
    post.deletedAt = Date.now();
    record('content', actor, 'post.delete', id, { authorId: post.authorId });
    return { status: 204 };
  };

  const allComments = () =>
    [...comments].flatMap(([postId, list]) =>
      list.map((comment) => ({ ...comment, postId })),
    );

  const deleteComment = ({ id, actor }) => {
    const comment = [...comments.values()]
      .flat()
      .find((item) => item.id === id && !item.deletedAt);
    if (!comment) throw notFound();
    comment.deletedAt = Date.now();
    record('content', actor, 'comment.delete', id, {
      authorId: comment.authorId,
    });
    return { status: 204 };
  };

  const fileView = ([id, file]) => {
    const status = fileStatus(file);
    return {
      id,
      ownerId: file.owner,
      fileName: file.fileName,
      mimeType: file.contentType,
      size: file.size,
      status,
      url: status === 'deleted' ? null : storageUrl(id),
      createdAt: file.createdAt,
      deletedAt: file.deletedAt ?? null,
    };
  };

  const deleteFile = ({ id, actor }) => {
    const file = files.get(id);
    // Only an upload never confirmed can be removed again; that is not logged twice.
    if (!file || (file.deletedAt && file.confirmed)) throw notFound();
    if (!file.deletedAt) {
      file.deletedAt = Date.now();
      record('content', actor, 'file.delete', id, { ownerId: file.owner });
    }
    file.bytes = null;
    return { status: 204 };
  };

  const ok = (body) => ({ status: 200, body });

  // Keyed by method, resource and how many path segments follow it.
  const handlers = {
    'POST members 1': ({ id, body }) => {
      if (id !== 'search') throw notFound();
      return ok(
        select([...users].map(memberView), body ?? {}, {
          matches: { status: (m) => m.status, role: (m) => m.role },
          text: (m) => `${m.email} ${m.nickname}`,
        }),
      );
    },
    'GET members 1': ({ id }) => ok(memberView(memberOf(id))),
    'POST members 2': changeMember,
    'GET terms 0': listTerms,
    'POST terms 0': publishTerms,
    'POST terms 2': translateTerms,
    'GET posts 0': ({ query }) =>
      ok(
        mapItems(
          // Kept newest first; `select` expects the order of writing.
          select(posts.toReversed(), query, {
            matches: {
              status: contentStatus,
              authorId: (p) => p.authorId,
              reported: (p) => String(openReports(p).length > 0),
            },
            text: (p) => p.title,
          }),
          summaryOf,
        ),
      ),
    'GET posts 1': ({ id }) => ok(detailOf(postOf(id))),
    'PUT posts 1': editPost,
    'POST posts 2': decide,
    'DELETE posts 1': deletePost,
    'GET comments 0': ({ query }) =>
      ok(
        select(allComments(), query, {
          matches: {
            status: contentStatus,
            postId: (c) => c.postId,
            authorId: (c) => c.authorId,
          },
          text: (c) => c.body,
        }),
      ),
    'DELETE comments 1': deleteComment,
    'GET files 0': ({ query }) =>
      ok(
        select([...files].map(fileView), query, {
          matches: { status: (f) => f.status, ownerId: (f) => f.ownerId },
        }),
      ),
    'DELETE files 1': deleteFile,
    'GET audit 1': ({ id, query }) => {
      if (!logs[id]) throw notFound();
      return ok(
        select(logs[id], query, {
          matches: {
            action: (entry) => entry.action,
            actorId: (entry) => entry.actorId,
            targetId: (entry) => entry.targetId,
          },
        }),
      );
    },
  };

  /** Answers an admin call, or returns null when the path is not one. */
  return async ({ method, url, actor, readBody }) => {
    const match = ADMIN_PATH.exec(url.pathname);
    if (!match) return null;
    if (!actor) return { status: 401, body: { status: 401 } };
    if (![...users.values()].some((u) => u.id === actor && u.role === 'admin'))
      return { status: 403, body: { status: 403 } };
    const [, resource, id, action] = match;
    const depth = [id, action].filter(Boolean).length;
    const handler = handlers[`${method} ${resource} ${depth}`];
    if (!handler) return { status: 404, body: { status: 404 } };
    try {
      return handler({
        id,
        action,
        actor,
        query: Object.fromEntries(url.searchParams),
        body: ['POST', 'PUT'].includes(method) ? await readBody() : undefined,
      });
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
      const { status, message: detail } = error;
      return { status, body: { status, detail } };
    }
  };
};
