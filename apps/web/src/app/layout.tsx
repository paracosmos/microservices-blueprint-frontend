import type { Metadata } from 'next';

import '@blueprint/ui/globals.css';
import { RootLayout } from '@blueprint/app/root-layout';

import { PreferencesStoreProvider } from '@/providers/preferences-store-provider';

export const metadata: Metadata = {
  title: 'Blueprint',
  description: 'Member app of the microservices blueprint.',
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
