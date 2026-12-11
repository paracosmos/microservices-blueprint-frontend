'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@blueprint/ui/components/button';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import {
  authorLabel,
  boardKeys,
  fetchPosts,
  formatDate,
  PAGE_SIZE,
  postHref,
} from './board-api';

interface PostListProps {
  /** Path that post ids are appended to; without it the titles are plain text. */
  basePath?: string;
}

/** Newest posts first, one page at a time. */
export const PostList = ({ basePath }: PostListProps) => {
  const [page, setPage] = useState(0);
  const posts = useQuery({
    queryKey: boardKeys.list(page),
    queryFn: () => fetchPosts(page),
    placeholderData: keepPreviousData,
  });

  if (posts.isPending) {
    return <Skeleton className="h-24 w-full" />;
  }
  if (posts.isError) {
    return (
      <div role="alert" className="flex items-center gap-2 text-sm">
        <span className="text-destructive">Could not load the posts.</span>
        <Button variant="outline" size="sm" onClick={() => posts.refetch()}>
          Retry
        </Button>
      </div>
    );
  }
  const { items, totalElements } = posts.data;
  const lastPage = Math.max(0, Math.ceil(totalElements / PAGE_SIZE) - 1);
  if (page > lastPage) {
    // Posts removed elsewhere can leave this page empty; move back to the last one.
    setPage(lastPage);
  }

  return (
    <div className="flex flex-col gap-4">
      {items.length === 0 ? (
        <p className="text-muted-foreground">No posts yet.</p>
      ) : (
        <ul className="divide-y rounded-lg border" data-testid="post-list">
          {items.map((post) => (
            <li key={post.id} className="flex flex-col gap-1 px-4 py-3">
              {basePath ? (
                <Link
                  href={postHref(basePath, post.id)}
                  className="font-medium hover:underline"
                >
                  {post.title}
                </Link>
              ) : (
                <span className="font-medium">{post.title}</span>
              )}
              <span className="text-xs text-muted-foreground">
                {authorLabel(post.authorId, post.authorNickname)} ·{' '}
                {formatDate(post.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{totalElements} posts</span>
        <nav aria-label="Pagination" className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= lastPage}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </nav>
      </div>
    </div>
  );
};
