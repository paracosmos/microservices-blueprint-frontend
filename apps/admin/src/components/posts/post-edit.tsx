'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { isNotFound } from '@blueprint/app/api-error';
import { postHref } from '@blueprint/app/board-api';
import { EditPostForm } from '@blueprint/app/post-form';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import { QueryError } from '@/components/query-error';
import {
  adminKeys,
  fetchAdminPost,
  ITEM_READS,
  refreshAdmin,
  updateAdminPost,
} from '@/lib/admin-api';
import { changeErrorText } from '@/lib/admin-errors';
import { POSTS_PATH } from '@/lib/routes';

/** The form for anyone's post; it opens with the text the backend has now. */
export const PostEdit = ({ id }: { id: string }) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const post = useQuery({
    queryKey: adminKeys.postEdit(id),
    queryFn: () => fetchAdminPost(id),
    ...ITEM_READS,
    staleTime: 0,
  });

  if (post.isPending || !post.isFetchedAfterMount) {
    return <Skeleton className="h-40 w-full" />;
  }
  if (post.isError && !isNotFound(post.error)) {
    return <QueryError query={post} />;
  }
  if (post.isError || post.data.deletedAt) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {t(post.isError ? 'postNotFound' : 'edit.deleted')}
      </p>
    );
  }
  return (
    <EditPostForm
      post={post.data}
      save={async (values) => {
        await updateAdminPost(id, values);
        await refreshAdmin(queryClient);
      }}
      failure={(error) => {
        const { key, values } = changeErrorText(error);
        return t(key, values);
      }}
      postHref={postHref(POSTS_PATH, id)}
    />
  );
};
