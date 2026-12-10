import { getSession } from '@blueprint/auth/next';
import Link from 'next/link';

import { buttonVariants } from '@blueprint/ui/components/button';

import { SiteHeader } from '@/components/site-header';

export default async function HomePage() {
  const session = await getSession();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-5xl flex-col items-start gap-4 px-4 py-16">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          Microservices blueprint
        </h1>
        <p className="max-w-prose text-muted-foreground">
          A starter front end for the Rust and Kotlin backends. Read the board
          freely; sign in to post, comment and see your account.
        </p>
        <Link href={session ? '/me' : '/signin'} className={buttonVariants()}>
          {session ? 'Go to your account' : 'Sign in'}
        </Link>
      </main>
    </>
  );
}
