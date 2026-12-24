import { NONCE_HEADER } from '@blueprint/auth';
import { Geist, Geist_Mono } from 'next/font/google';
import { headers } from 'next/headers';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import type * as React from 'react';

import { cn } from '@blueprint/ui/lib/utils';

import { Providers } from './providers';

const fontSans = Geist({ subsets: ['latin'], variable: '--font-sans' });
const fontMono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono' });

/** html and body shared by both apps; each app imports the global CSS itself. */
export const RootLayout = async ({
  children,
}: Readonly<{ children: React.ReactNode }>) => {
  // Reading the request makes every page dynamic, which the per-request CSP nonce needs.
  const locale = await getLocale();
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;
  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={cn(
        'font-sans antialiased',
        fontSans.variable,
        fontMono.variable,
      )}
    >
      <body>
        <NextIntlClientProvider>
          <Providers nonce={nonce}>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
};
