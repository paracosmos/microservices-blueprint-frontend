import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import '@blueprint/ui/globals.css';
import { RootLayout } from '@blueprint/app/root-layout';

import { PreferencesStoreProvider } from '@/providers/preferences-store-provider';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('pages');
  return { title: 'Blueprint', description: t('description') };
}

export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <RootLayout>
      <PreferencesStoreProvider>{children}</PreferencesStoreProvider>
    </RootLayout>
  );
}
