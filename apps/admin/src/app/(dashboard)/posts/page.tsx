import Link from 'next/link';
import { Suspense } from 'react';

import { buttonVariants } from '@blueprint/ui/components/button';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import { AdminPostList } from '@/components/posts/admin-post-list';
import { PageHeader } from '@/components/page-header';
import { verifyAdmin } from '@/lib/dal';
import { NEW_POST_PATH } from '@/lib/routes';

export default async function PostsPage() {
  await verifyAdmin();
  return (
    <>
      <PageHeader
        title="게시글"
        action={
          <Link href={NEW_POST_PATH} className={buttonVariants()}>
            새 글
          </Link>
        }
      />
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <AdminPostList />
      </Suspense>
    </>
  );
}
