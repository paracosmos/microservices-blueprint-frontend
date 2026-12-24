'use client';

import { postHref } from '@blueprint/app/board-api';
import type { AdminPostSummary } from '@blueprint/schema';
import Link from 'next/link';

import { AdminList, rulesOf } from '@/components/admin-list';
import type { Column } from '@/components/data-table';
import { Person } from '@/components/person';
import { StatusBadge, statusOptions } from '@/components/status-badge';
import { Time } from '@/components/time';
import { adminKeys, fetchAdminPosts } from '@/lib/admin-api';
import { POSTS_PATH } from '@/lib/routes';

import { PostActions } from './post-actions';
import { postStatus } from './post-status';

const FILTERS = [
  {
    name: 'status',
    label: 'fields.status',
    options: statusOptions('visible', 'hidden', 'deleted'),
  },
  {
    name: 'reported',
    label: 'fields.reports',
    options: [{ value: 'true', label: 'reports.open' }],
  },
  { name: 'authorId', label: 'fields.authorId' },
] as const;
const RULES = rulesOf(FILTERS, true);

const COLUMNS: Column<AdminPostSummary>[] = [
  {
    header: 'fields.title',
    cell: ({ id, title }) => (
      <Link
        href={postHref(POSTS_PATH, id)}
        className="line-clamp-2 max-w-md font-medium whitespace-normal hover:underline"
      >
        {title}
      </Link>
    ),
  },
  {
    header: 'fields.author',
    cell: ({ authorId, authorNickname }) => (
      <Person id={authorId} nickname={authorNickname} />
    ),
  },
  {
    header: 'fields.status',
    cell: (post) => <StatusBadge status={postStatus(post)} />,
  },
  {
    header: 'fields.reports',
    cell: ({ openReports }) => openReports || null,
  },
  {
    header: 'fields.written',
    cell: ({ createdAt }) => <Time at={createdAt} />,
  },
  { header: 'fields.manage', cell: (post) => <PostActions post={post} /> },
];

export const AdminPostList = () => (
  <AdminList
    items="posts"
    rules={RULES}
    filters={FILTERS}
    columns={COLUMNS}
    keyOf={adminKeys.posts}
    fetchPage={fetchAdminPosts}
    searchLabel="searches.posts"
  />
);
