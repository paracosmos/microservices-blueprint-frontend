import { getSession } from '@blueprint/auth/next';
import Link from 'next/link';

import { PostList } from '@blueprint/app/post-list';
import { buttonVariants } from '@blueprint/ui/components/button';

import { SiteHeader } from '@/components/site-header';
import { NEW_POST_PATH, POSTS_PATH, signInHref } from '@/lib/routes';

export default async function PostsPage() {
  const session = await getSession();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10">
        <div className="flex items-center justify-between">
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Board
          </h1>
          <Link
            href={session ? NEW_POST_PATH : signInHref(NEW_POST_PATH)}
            className={buttonVariants()}
          >
            New post
          </Link>
        </div>
        <PostList basePath={POSTS_PATH} />
      </main>
    </>
  );
}
