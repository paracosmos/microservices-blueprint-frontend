import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { Skeleton } from '@blueprint/ui/components/skeleton';

import { AuditLog } from '@/components/audit/audit-log';
import { PageHeader } from '@/components/page-header';
import { verifyAdmin } from '@/lib/dal';

export default async function AuditPage() {
  await verifyAdmin();
  const t = await getTranslations('pages');
  return (
    <>
      <PageHeader title={t('audit')} />
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <AuditLog />
      </Suspense>
    </>
  );
}
