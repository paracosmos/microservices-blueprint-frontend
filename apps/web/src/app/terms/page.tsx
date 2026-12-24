import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { LegalDocument } from '@/components/legal-document';
import { TermsEn } from '@/content/terms.en';
import { TermsKo } from '@/content/terms.ko';
import { LEGAL } from '@/lib/legal';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('pages');
  return { title: `${t('terms')} | Blueprint` };
}

export default async function TermsPage() {
  const t = await getTranslations('pages');
  return (
    <LegalDocument title={t('terms')} effectiveDate={LEGAL.effectiveDate.terms}>
      {(await getLocale()) === 'ko' ? <TermsKo /> : <TermsEn />}
    </LegalDocument>
  );
}
