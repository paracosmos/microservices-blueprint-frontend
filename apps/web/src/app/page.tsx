import { getSession } from '@blueprint/auth/next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

import { buttonVariants } from '@blueprint/ui/components/button';

import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';

export default async function HomePage() {
  const [t, session] = await Promise.all([
    getTranslations('home'),
    getSession(),
  ]);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-5xl flex-col items-start gap-4 px-4 py-16">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          Microservices blueprint
        </h1>
        <p className="max-w-prose text-muted-foreground">{t('intro')}</p>
        <Link href={session ? '/me' : '/signin'} className={buttonVariants()}>
          {t(session ? 'account' : 'signIn')}
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
