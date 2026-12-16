import Link from 'next/link';

import { PRIVACY_PATH, TERMS_PATH } from '@/lib/legal';

export function SiteFooter() {
  return (
    <footer className="border-t">
      <nav className="mx-auto flex max-w-5xl gap-4 px-4 py-6 text-sm text-muted-foreground">
        <Link href={PRIVACY_PATH} className="hover:text-foreground">
          개인정보처리방침
        </Link>
        <Link href={TERMS_PATH} className="hover:text-foreground">
          이용약관
        </Link>
      </nav>
    </footer>
  );
}
