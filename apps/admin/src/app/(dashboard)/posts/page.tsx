import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { buttonVariants } from '@blueprint/ui/components/button';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import { AdminPostList } from '@/components/posts/admin-post-list';
import { PageHeader } from '@/components/page-header';
import { verifyAdmin } from '@/lib/dal';
import { NEW_POST_PATH } from '@/lib/routes';

export default async function PostsPage() {
  await verifyAdmin();
  const t = await getTranslations('pages');
  return (
    <>
      <PageHeader
        title={t('posts')}
        action={
          <Link href={NEW_POST_PATH} className={buttonVariants()}>
            {t('newPost')}
          </Link>
        }
      />
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <AdminPostList />
      </Suspense>
    </>
  );
}
