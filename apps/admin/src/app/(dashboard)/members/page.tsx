import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { Skeleton } from '@blueprint/ui/components/skeleton';

import { MemberList } from '@/components/members/member-list';
import { PageHeader } from '@/components/page-header';
import { verifyAdmin } from '@/lib/dal';

export default async function MembersPage() {
  await verifyAdmin();
  const t = await getTranslations('pages');
  return (
    <>
      <PageHeader title={t('members')} />
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <MemberList />
      </Suspense>
    </>
  );
}
