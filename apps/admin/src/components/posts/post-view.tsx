'use client';

import { useQuery } from '@tanstack/react-query';

import {
  authorLabel,
  boardKeys,
  fetchPost,
  formatDate,
  isNotFound,
} from '@blueprint/app/board-api';
import { PostContent } from '@blueprint/editor/post-content';
import { Skeleton } from '@blueprint/ui/components/skeleton';

/** A post as an admin reads it; moderation waits for the backend admin API. */
export const PostView = ({ id }: { id: string }) => {
  const post = useQuery({
    queryKey: boardKeys.post(id),
    queryFn: () => fetchPost(id),
  });

  if (post.isPending) {
    return <Skeleton className="h-40 w-full" />;
  }
  if (post.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {isNotFound(post.error)
          ? 'This post does not exist.'
          : 'Could not load the post.'}
      </p>
    );
  }

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          {post.data.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          {authorLabel(post.data.authorId, post.data.authorNickname)} ·{' '}
          {formatDate(post.data.createdAt)}
        </p>
      </header>
      <PostContent markdown={post.data.content} />
    </article>
  );
};
