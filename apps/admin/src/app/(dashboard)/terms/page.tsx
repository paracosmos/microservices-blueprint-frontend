import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { buttonVariants } from '@blueprint/ui/components/button';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import { TermsList } from '@/components/terms/terms-list';
import { PageHeader } from '@/components/page-header';
import { verifyAdmin } from '@/lib/dal';
import { NEW_TERMS_PATH } from '@/lib/routes';

export default async function TermsPage() {
  await verifyAdmin();
  const t = await getTranslations('pages');
  return (
    <>
      <PageHeader
        title={t('terms')}
        action={
          <Link href={NEW_TERMS_PATH} className={buttonVariants()}>
            {t('newVersion')}
          </Link>
        }
      />
      <p className="text-muted-foreground">{t('termsNote')}</p>
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <TermsList />
      </Suspense>
    </>
  );
}
