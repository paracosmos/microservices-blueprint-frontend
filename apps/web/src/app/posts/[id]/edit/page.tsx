import { editPostHref } from '@blueprint/app/board-api';
import { requireSession } from '@blueprint/auth/next';
import { getTranslations } from 'next-intl/server';

import { EditPost } from '@/components/posts/edit-post';
import { SiteHeader } from '@/components/site-header';
import { POSTS_PATH, signInHref } from '@/lib/routes';

export default async function EditPostPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  // The proxy lets reads of /posts/* through, so this page checks the session itself.
  const session = await requireSession({
    signInPath: signInHref(editPostHref(POSTS_PATH, id)),
  });
  const t = await getTranslations('board');

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {t('editPost')}
        </h1>
        <EditPost id={id} viewerId={session.sub} />
      </main>
    </>
  );
}
