import { getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { TermsForm } from '@/components/terms/terms-form';
import { verifyAdmin } from '@/lib/dal';

export default async function NewTermsPage() {
  await verifyAdmin();
  const t = await getTranslations('pages');
  return (
    <>
      <PageHeader title={t('newTerms')} />
      <TermsForm />
    </>
  );
}
