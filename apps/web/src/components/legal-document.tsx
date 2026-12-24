import { useTranslations } from 'next-intl';
import type * as React from 'react';

import { SiteFooter } from './site-footer';
import { SiteHeader } from './site-header';

/** Page shell for a policy: title, effective date, then numbered sections. */
export function LegalDocument({
  title,
  effectiveDate,
  children,
}: Readonly<{
  title: string;
  effectiveDate: string;
  children: React.ReactNode;
}>) {
  const t = useTranslations('legal');
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-12 text-sm leading-relaxed [&_h2]:mt-4 [&_h2]:text-base [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc">
        <header className="flex flex-col gap-2">
          <h1 className="font-heading text-2xl font-semibold tracking-tight">
            {title}
          </h1>
          <p className="text-muted-foreground">
            {t('effectiveDate', { date: effectiveDate })}
          </p>
        </header>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
