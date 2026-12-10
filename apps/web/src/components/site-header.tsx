import Link from 'next/link';

import { ModeToggle } from '@blueprint/ui/components/mode-toggle';

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="font-heading font-semibold">
          Blueprint
        </Link>
        <div className="flex items-center gap-2">
          {children}
          <ModeToggle />
        </div>
      </div>
    </header>
  );
}
