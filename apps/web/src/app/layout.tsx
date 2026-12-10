import type { Metadata } from 'next';

import '@blueprint/ui/globals.css';
import { RootLayout } from '@blueprint/app/root-layout';

export const metadata: Metadata = {
  title: 'Blueprint',
  description: 'Member app of the microservices blueprint.',
};

export default RootLayout;
