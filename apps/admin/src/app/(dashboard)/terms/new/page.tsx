import { PageHeader } from '@/components/page-header';
import { TermsForm } from '@/components/terms/terms-form';
import { verifyAdmin } from '@/lib/dal';

export default async function NewTermsPage() {
  await verifyAdmin();
  return (
    <>
      <PageHeader title="새 약관 버전" />
      <TermsForm />
    </>
  );
}
