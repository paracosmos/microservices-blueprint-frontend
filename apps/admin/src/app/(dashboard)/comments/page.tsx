import { Suspense } from 'react';

import { Skeleton } from '@blueprint/ui/components/skeleton';

import { CommentList } from '@/components/comments/comment-list';
import { PageHeader } from '@/components/page-header';
import { verifyAdmin } from '@/lib/dal';

export default async function CommentsPage() {
  await verifyAdmin();
  return (
    <>
      <PageHeader title="댓글" />
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <CommentList />
      </Suspense>
    </>
  );
}
