import type { Metadata } from 'next';

import '@blueprint/ui/globals.css';
import { RootLayout } from '@blueprint/app/root-layout';

import { PreferencesStoreProvider } from '@/providers/preferences-store-provider';

export const metadata: Metadata = {
  title: 'Blueprint',
  description: 'microservices blueprint 회원용 앱',
};

export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <RootLayout>
      <PreferencesStoreProvider>{children}</PreferencesStoreProvider>
    </RootLayout>
  );
}
