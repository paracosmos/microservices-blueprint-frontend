import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { Skeleton } from '@blueprint/ui/components/skeleton';

import { FileList } from '@/components/files/file-list';
import { PageHeader } from '@/components/page-header';
import { verifyAdmin } from '@/lib/dal';

export default async function FilesPage() {
  await verifyAdmin();
  const t = await getTranslations('pages');
  return (
    <>
      <PageHeader title={t('files')} />
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <FileList />
      </Suspense>
    </>
  );
}
