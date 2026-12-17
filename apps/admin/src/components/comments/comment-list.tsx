'use client';

import { postHref } from '@blueprint/app/board-api';
import type { AdminComment } from '@blueprint/schema';
import Link from 'next/link';

import { AdminList, rulesOf } from '@/components/admin-list';
import type { Column } from '@/components/data-table';
import { Person } from '@/components/person';
import { ActionButton } from '@/components/reason-dialog';
import { StatusBadge, statusOptions } from '@/components/status-badge';
import { adminKeys, fetchAdminComments, removeContent } from '@/lib/admin-api';
import { formatTime } from '@/lib/format';
import { POSTS_PATH } from '@/lib/routes';

/** Enough of a comment to tell its button apart. */
const LABEL_LENGTH = 30;

const FILTERS = [
  {
    name: 'status',
    label: '상태',
    options: statusOptions('visible', 'deleted'),
  },
  { name: 'postId', label: '글 id' },
  { name: 'authorId', label: '작성자 id' },
];
const RULES = rulesOf(FILTERS, true);

const COLUMNS: Column<AdminComment>[] = [
  {
    header: '내용',
    cell: ({ body }) => (
      <p className="line-clamp-2 max-w-md whitespace-normal">{body}</p>
    ),
  },
  {
    header: '작성자',
    cell: ({ authorId, authorNickname }) => (
      <Person id={authorId} nickname={authorNickname} />
    ),
  },
  {
    header: '글',
    cell: ({ postId }) => (
      <Link
        href={postHref(POSTS_PATH, postId)}
        className="underline-offset-4 hover:underline"
      >
        글 보기
      </Link>
    ),
  },
  {
    header: '상태',
    cell: ({ deletedAt }) => (
      <StatusBadge status={deletedAt ? 'deleted' : 'visible'} />
    ),
  },
  { header: '작성일', cell: ({ createdAt }) => formatTime(createdAt) },
  {
    header: '관리',
    cell: ({ id, body, deletedAt }) =>
      deletedAt ? null : (
        <ActionButton
          destructive
          label="삭제"
          accessibleLabel={`삭제: ${body.slice(0, LABEL_LENGTH)}`}
          title="이 댓글을 삭제할까요?"
          description="되돌릴 수 없습니다."
          action={() => removeContent('comments', id)}
        />
      ),
  },
];

export const CommentList = () => (
  <AdminList
    noun="댓글"
    rules={RULES}
    filters={FILTERS}
    columns={COLUMNS}
    keyOf={adminKeys.comments}
    fetchPage={fetchAdminComments}
    searchLabel="내용 검색"
  />
);
