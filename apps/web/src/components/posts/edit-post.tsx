'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { isForbidden, isNotFound } from '@blueprint/app/api-error';
import {
  boardKeys,
  fetchPost,
  postHref,
  updatePost,
} from '@blueprint/app/board-api';
import { EditPostForm } from '@blueprint/app/post-form';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import { POSTS_PATH } from '@/lib/routes';

/** The message key for an edit that was not saved. */
const editFailure = (error: Error) => {
  if (isNotFound(error)) {
    return 'notFound';
  }
  return isForbidden(error) ? 'editRefused' : 'editFailed';
};

interface EditPostProps {
  id: string;
  viewerId: string;
}

/** The form for the post's author; it opens with the text the backend has now. */
export const EditPost = ({ id, viewerId }: EditPostProps) => {
  const t = useTranslations('postDetail');
  const queryClient = useQueryClient();
  const post = useQuery({
    queryKey: boardKeys.edit(id),
    queryFn: () => fetchPost(id, true),
    staleTime: 0,
    // A failed background read would replace the open form.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  if (!post.isFetchedAfterMount) {
    return <Skeleton className="h-40 w-full" />;
  }
  if (post.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {t(isNotFound(post.error) ? 'notFound' : 'loadFailed')}
      </p>
    );
  }
  if (post.data?.authorId !== viewerId) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {t('editForbidden')}
      </p>
    );
  }
  return (
    <EditPostForm
      post={post.data}
      save={async (values) => {
        const saved = await updatePost(id, values);
        queryClient.setQueryData(boardKeys.post(id), saved);
        await queryClient.invalidateQueries({ queryKey: boardKeys.lists() });
      }}
      failure={(error) => t(editFailure(error))}
      postHref={postHref(POSTS_PATH, id)}
    />
  );
};
