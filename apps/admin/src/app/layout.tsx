import type { Metadata } from 'next';

import '@blueprint/ui/globals.css';
import { RootLayout } from '@blueprint/app/root-layout';

export const metadata: Metadata = {
  title: 'Blueprint Admin',
  description: 'microservices blueprint 관리자 앱',
  robots: { index: false, follow: false },
};

export default RootLayout;
