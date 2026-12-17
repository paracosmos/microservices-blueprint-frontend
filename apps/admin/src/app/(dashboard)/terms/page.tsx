import Link from 'next/link';
import { Suspense } from 'react';

import { buttonVariants } from '@blueprint/ui/components/button';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import { TermsList } from '@/components/terms/terms-list';
import { PageHeader } from '@/components/page-header';
import { verifyAdmin } from '@/lib/dal';
import { NEW_TERMS_PATH } from '@/lib/routes';

export default async function TermsPage() {
  await verifyAdmin();
  return (
    <>
      <PageHeader
        title="약관"
        action={
          <Link href={NEW_TERMS_PATH} className={buttonVariants()}>
            새 버전
          </Link>
        }
      />
      <p className="text-muted-foreground">
        발행한 버전은 고치거나 지울 수 없습니다. 바꾸려면 새 버전을 발행하세요.
      </p>
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <TermsList />
      </Suspense>
    </>
  );
}
