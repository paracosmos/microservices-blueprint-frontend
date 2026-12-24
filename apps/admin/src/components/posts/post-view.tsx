'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { isNotFound } from '@blueprint/app/api-error';
import { PostContent } from '@blueprint/editor/post-content';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import { PageHeader } from '@/components/page-header';
import { Person } from '@/components/person';
import { QueryError } from '@/components/query-error';
import { StatusBadge } from '@/components/status-badge';
import { Time } from '@/components/time';
import { adminKeys, fetchAdminPost, ITEM_READS } from '@/lib/admin-api';

import { OpenReports } from './open-reports';
import { PostActions } from './post-actions';
import { postStatus } from './post-status';

/** A post as an admin reads it, hidden and deleted ones included. */
export const PostView = ({ id }: { id: string }) => {
  const t = useTranslations();
  const post = useQuery({
    queryKey: adminKeys.post(id),
    queryFn: () => fetchAdminPost(id),
    ...ITEM_READS,
  });

  if (post.isPending) {
    return <Skeleton className="h-40 w-full" />;
  }
  if (post.isLoadingError) {
    return isNotFound(post.error) ? (
      <p role="alert" className="text-sm text-destructive">
        {t('postNotFound')}
      </p>
    ) : (
      <QueryError query={post} />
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
            <Time at={createdAt} />
          </span>
        </div>
      </header>
      {post.isRefetchError && <QueryError query={post} />}
      <OpenReports reasons={post.data.reportReasons} />
      <PostContent markdown={content} />
    </article>
  );
};
