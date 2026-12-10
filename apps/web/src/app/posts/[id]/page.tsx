import { getSession } from '@blueprint/auth/next';

import { PostDetail } from '@/components/posts/post-detail';
import { SiteHeader } from '@/components/site-header';
import { POSTS_PATH, signInHref } from '@/lib/routes';
import { postHref } from '@blueprint/app/board-api';

export default async function PostPage({
  params,
}: Readonly<{
  params: Promise<{ id: string }>;
}>) {
  const [{ id }, session] = await Promise.all([params, getSession()]);
  const here = postHref(POSTS_PATH, id);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
        <PostDetail
          id={id}
          viewerId={session?.sub ?? null}
          signInHref={signInHref(here)}
          listHref={POSTS_PATH}
        />
      </main>
    </>
  );
}
