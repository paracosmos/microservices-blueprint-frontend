import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';

import '@blueprint/ui/globals.css';
import { cn } from '@blueprint/ui/lib/utils';

import { Providers } from '@/components/providers';

const fontSans = Geist({ subsets: ['latin'], variable: '--font-sans' });
const fontMono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono' });

export const metadata: Metadata = {
  title: 'Blueprint Admin',
  description: 'Admin app of the microservices blueprint.',
  robots: { index: false, follow: false },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        'font-sans antialiased',
        fontSans.variable,
        fontMono.variable,
      )}
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
