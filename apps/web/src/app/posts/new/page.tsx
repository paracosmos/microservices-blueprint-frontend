import { requireSession } from '@blueprint/auth/next';
import { PostForm } from '@blueprint/app/post-form';
import { getTranslations } from 'next-intl/server';

import { SiteHeader } from '@/components/site-header';
import { NEW_POST_PATH, POSTS_PATH, signInHref } from '@/lib/routes';

export default async function NewPostPage() {
  // The proxy lets reads of /posts/* through, so this page checks the session itself.
  await requireSession({ signInPath: signInHref(NEW_POST_PATH) });
  const t = await getTranslations('board');

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {t('newPost')}
        </h1>
        <PostForm basePath={POSTS_PATH} />
      </main>
    </>
  );
}
