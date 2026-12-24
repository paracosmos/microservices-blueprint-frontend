import { getSession } from '@blueprint/auth/next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { PostList } from '@blueprint/app/post-list';
import { BOARD_SEARCH_BOX, flagEnabled, memberContext } from '@blueprint/flags';
import { buttonVariants } from '@blueprint/ui/components/button';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import { SiteHeader } from '@/components/site-header';
import { NEW_POST_PATH, POSTS_PATH, signInHref } from '@/lib/routes';

export default async function PostsPage() {
  const t = await getTranslations('board');
  const session = await getSession();
  const searchable = await flagEnabled(
    BOARD_SEARCH_BOX,
    false,
    memberContext(session),
  );

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10">
        <div className="flex items-center justify-between">
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            {t('title')}
          </h1>
          <Link
            href={session ? NEW_POST_PATH : signInHref(NEW_POST_PATH)}
            className={buttonVariants()}
          >
            {t('newPost')}
          </Link>
        </div>
        <Suspense fallback={<Skeleton className="h-24 w-full" />}>
          <PostList
            basePath={POSTS_PATH}
            searchable={searchable}
            signedIn={session !== null}
          />
        </Suspense>
      </main>
    </>
  );
}
