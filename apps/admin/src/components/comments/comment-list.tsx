'use client';

import { postHref } from '@blueprint/app/board-api';
import type { AdminComment } from '@blueprint/schema';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { AdminList, rulesOf } from '@/components/admin-list';
import type { Column } from '@/components/data-table';
import { Person } from '@/components/person';
import { ActionButton } from '@/components/reason-dialog';
import { StatusBadge, statusOptions } from '@/components/status-badge';
import { Text } from '@/components/text';
import { Time } from '@/components/time';
import { adminKeys, fetchAdminComments, removeContent } from '@/lib/admin-api';
import { POSTS_PATH } from '@/lib/routes';

/** Enough of a comment to tell its button apart. */
const LABEL_LENGTH = 30;

const FILTERS = [
  {
    name: 'status',
    label: 'fields.status',
    options: statusOptions('visible', 'deleted'),
  },
  { name: 'postId', label: 'fields.postId' },
  { name: 'authorId', label: 'fields.authorId' },
] as const;
const RULES = rulesOf(FILTERS, true);

const DeleteComment = ({
  comment: { id, body },
}: {
  comment: AdminComment;
}) => {
  const t = useTranslations('remove');
  return (
    <ActionButton
      destructive
      label={t('label')}
      accessibleLabel={t('named', { name: body.slice(0, LABEL_LENGTH) })}
      title={t('comment.title')}
      description={t('comment.description')}
      action={() => removeContent('comments', id)}
    />
  );
};

const COLUMNS: Column<AdminComment>[] = [
  {
    header: 'fields.content',
    cell: ({ body }) => (
      <p className="line-clamp-2 max-w-md whitespace-normal">{body}</p>
    ),
  },
  {
    header: 'fields.author',
    cell: ({ authorId, authorNickname }) => (
      <Person id={authorId} nickname={authorNickname} />
    ),
  },
  {
    header: 'fields.post',
    cell: ({ postId }) => (
      <Link
        href={postHref(POSTS_PATH, postId)}
        className="underline-offset-4 hover:underline"
      >
        <Text name="viewPost" />
      </Link>
    ),
  },
  {
    header: 'fields.status',
    cell: ({ deletedAt }) => (
      <StatusBadge status={deletedAt ? 'deleted' : 'visible'} />
    ),
  },
  {
    header: 'fields.written',
    cell: ({ createdAt }) => <Time at={createdAt} />,
  },
  {
    header: 'fields.manage',
    cell: (comment) =>
      comment.deletedAt ? null : <DeleteComment comment={comment} />,
  },
];

export const CommentList = () => (
  <AdminList
    items="comments"
    rules={RULES}
    filters={FILTERS}
    columns={COLUMNS}
    keyOf={adminKeys.comments}
    fetchPage={fetchAdminComments}
    searchLabel="searches.comments"
  />
);
