import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { PostEdit } from '@/components/posts/post-edit';
import { verifyAdmin } from '@/lib/dal';

export default async function EditPostPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  await verifyAdmin();
  const { id } = await params;
  const t = await getTranslations('pages');
  return (
    <>
      <PageHeader title={t('editPost')} />
      <PostEdit id={id} />
    </>
  );
}
