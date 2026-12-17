import { Suspense } from 'react';

import { Skeleton } from '@blueprint/ui/components/skeleton';

import { FileList } from '@/components/files/file-list';
import { PageHeader } from '@/components/page-header';
import { verifyAdmin } from '@/lib/dal';

export default async function FilesPage() {
  await verifyAdmin();
  return (
    <>
      <PageHeader title="파일" />
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <FileList />
      </Suspense>
    </>
  );
}
