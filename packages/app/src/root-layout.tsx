import { Geist, Geist_Mono } from 'next/font/google';
import type * as React from 'react';

import { cn } from '@blueprint/ui/lib/utils';

import { Providers } from './providers';

const fontSans = Geist({ subsets: ['latin'], variable: '--font-sans' });
const fontMono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono' });

/** html and body shared by both apps; each app imports the global CSS itself. */
export function RootLayout({ children }: { children: React.ReactNode }) {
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
