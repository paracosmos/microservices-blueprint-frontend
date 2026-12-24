import { PostForm } from '@blueprint/app/post-form';
import { getTranslations } from 'next-intl/server';

import { POSTS_PATH } from '@/lib/routes';
import { verifyAdmin } from '@/lib/dal';

export default async function NewPostPage() {
  await verifyAdmin();
  const t = await getTranslations('pages');
  return (
    <>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        {t('newPost')}
      </h1>
      <PostForm basePath={POSTS_PATH} />
    </>
  );
}
