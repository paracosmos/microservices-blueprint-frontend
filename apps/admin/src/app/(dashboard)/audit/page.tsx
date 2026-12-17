import { Suspense } from 'react';

import { Skeleton } from '@blueprint/ui/components/skeleton';

import { AuditLog } from '@/components/audit/audit-log';
import { PageHeader } from '@/components/page-header';
import { verifyAdmin } from '@/lib/dal';

export default async function AuditPage() {
  await verifyAdmin();
  return (
    <>
      <PageHeader title="감사 로그" />
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <AuditLog />
      </Suspense>
    </>
  );
}
