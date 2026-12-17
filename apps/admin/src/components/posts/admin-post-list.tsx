'use client';

import { postHref } from '@blueprint/app/board-api';
import type { AdminPostSummary } from '@blueprint/schema';
import Link from 'next/link';

import { AdminList, rulesOf } from '@/components/admin-list';
import type { Column } from '@/components/data-table';
import { Person } from '@/components/person';
import { StatusBadge, statusOptions } from '@/components/status-badge';
import { adminKeys, fetchAdminPosts } from '@/lib/admin-api';
import { formatTime } from '@/lib/format';
import { POSTS_PATH } from '@/lib/routes';

import { PostActions } from './post-actions';
import { postStatus } from './post-status';

const FILTERS = [
  {
    name: 'status',
    label: '상태',
    options: statusOptions('visible', 'hidden', 'deleted'),
  },
  { name: 'authorId', label: '작성자 id' },
];
const RULES = rulesOf(FILTERS, true);

const COLUMNS: Column<AdminPostSummary>[] = [
  {
    header: '제목',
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
    header: '작성자',
    cell: ({ authorId, authorNickname }) => (
      <Person id={authorId} nickname={authorNickname} />
    ),
  },
  {
    header: '상태',
    cell: (post) => <StatusBadge status={postStatus(post)} />,
  },
  { header: '작성일', cell: ({ createdAt }) => formatTime(createdAt) },
  { header: '관리', cell: (post) => <PostActions post={post} /> },
];

export const AdminPostList = () => (
  <AdminList
    noun="게시글"
    rules={RULES}
    filters={FILTERS}
    columns={COLUMNS}
    keyOf={adminKeys.posts}
    fetchPage={fetchAdminPosts}
    searchLabel="제목 검색"
  />
);
