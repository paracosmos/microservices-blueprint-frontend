import { getSession } from '@blueprint/auth/next';
import Link from 'next/link';

import { buttonVariants } from '@blueprint/ui/components/button';

import { SiteFooter } from '@/components/site-footer';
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
          Rust와 Kotlin 백엔드를 위한 프런트엔드 스타터입니다. 게시판은 누구나
          읽을 수 있고, 로그인하면 글과 댓글을 쓰고 내 계정을 볼 수 있습니다.
        </p>
        <Link href={session ? '/me' : '/signin'} className={buttonVariants()}>
          {session ? '내 계정' : '로그인'}
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
