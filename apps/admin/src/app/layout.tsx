import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import '@blueprint/ui/globals.css';
import { RootLayout } from '@blueprint/app/root-layout';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('pages');
  return {
    title: 'Blueprint Admin',
    description: t('description'),
    robots: { index: false, follow: false },
  };
}

export default RootLayout;
