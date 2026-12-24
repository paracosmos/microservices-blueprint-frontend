import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { LegalDocument } from '@/components/legal-document';
import { PrivacyEn } from '@/content/privacy.en';
import { PrivacyKo } from '@/content/privacy.ko';
import { LEGAL } from '@/lib/legal';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('pages');
  return { title: `${t('privacy')} | Blueprint` };
}

export default async function PrivacyPage() {
  const t = await getTranslations('pages');
  return (
    <LegalDocument
      title={t('privacy')}
      effectiveDate={LEGAL.effectiveDate.privacy}
    >
      {(await getLocale()) === 'ko' ? <PrivacyKo /> : <PrivacyEn />}
    </LegalDocument>
  );
}
