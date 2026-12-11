import Link from 'next/link';

import { Logo } from '@blueprint/ui/components/logo';
import { ModeToggle } from '@blueprint/ui/components/mode-toggle';

import { POSTS_PATH } from '@/lib/routes';

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <nav className="flex items-center gap-4">
          <Link href="/">
            <Logo />
          </Link>
          <Link
            href={POSTS_PATH}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Board
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          {children}
          <ModeToggle />
        </div>
      </div>
    </header>
  );
}
