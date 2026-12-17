'use client';

import { useQuery } from '@tanstack/react-query';

import { isNotFound, retryList } from '@blueprint/app/api-error';
import { PostContent } from '@blueprint/editor/post-content';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import { PageHeader } from '@/components/page-header';
import { Person } from '@/components/person';
import { StatusBadge } from '@/components/status-badge';
import { adminKeys, fetchAdminPost } from '@/lib/admin-api';
import { readErrorMessage } from '@/lib/admin-errors';
import { formatTime } from '@/lib/format';

import { PostActions } from './post-actions';
import { postStatus } from './post-status';

/** A post as an admin reads it, hidden and deleted ones included. */
export const PostView = ({ id }: { id: string }) => {
  const post = useQuery({
    queryKey: adminKeys.post(id),
    queryFn: () => fetchAdminPost(id),
    retry: retryList,
  });

  if (post.isPending) {
    return <Skeleton className="h-40 w-full" />;
  }
  if (post.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {isNotFound(post.error)
          ? '존재하지 않는 게시글입니다.'
          : readErrorMessage(post.error)}
      </p>
    );
  }

  const { title, content, authorId, authorNickname, createdAt } = post.data;
  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <PageHeader title={title} action={<PostActions post={post.data} />} />
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <StatusBadge status={postStatus(post.data)} />
          <span>
            <Person id={authorId} nickname={authorNickname} /> ·{' '}
            {formatTime(createdAt)}
          </span>
        </div>
      </header>
      <PostContent markdown={content} />
    </article>
  );
};
