import Link from 'next/link';
import { Suspense } from 'react';

import { PostList } from '@blueprint/app/post-list';
import { BOARD_SEARCH_BOX, flagEnabled, memberContext } from '@blueprint/flags';
import { buttonVariants } from '@blueprint/ui/components/button';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import { verifyAdmin } from '@/lib/dal';
import { NEW_POST_PATH, POSTS_PATH } from '@/lib/routes';

export default async function PostsPage() {
  const admin = await verifyAdmin();
  const searchable = await flagEnabled(
    BOARD_SEARCH_BOX,
    false,
    memberContext(admin),
  );
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          게시글
        </h1>
        <Link href={NEW_POST_PATH} className={buttonVariants()}>
          새 글
        </Link>
      </div>
      <p className="text-muted-foreground">
        게시판의 모든 게시글입니다. 관리 기능은 백엔드 관리자 API와 함께 제공될
        예정이며, 지금은 작성자만 글을 삭제할 수 있습니다.
      </p>
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <PostList basePath={POSTS_PATH} searchable={searchable} />
      </Suspense>
    </>
  );
}
