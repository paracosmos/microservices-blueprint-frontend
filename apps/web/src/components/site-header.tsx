import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { LocaleSelect } from '@blueprint/app/locale-select';
import { Logo } from '@blueprint/ui/components/logo';
import { ModeToggle } from '@blueprint/ui/components/mode-toggle';

import { MemberNotifications } from '@/components/notifications/member-notifications';
import { POSTS_PATH } from '@/lib/routes';

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  const t = useTranslations('board');
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <nav className="flex items-center gap-2 sm:gap-4">
          <Link href="/">
            {/* The mark alone where the menu needs the room; the name stays for screen readers. */}
            <Logo className="max-[389px]:[&_[data-slot=logo-text]]:sr-only" />
          </Link>
          <Link
            href={POSTS_PATH}
            className="text-sm whitespace-nowrap text-muted-foreground hover:text-foreground"
          >
            {t('title')}
          </Link>
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <MemberNotifications />
          {children}
          <LocaleSelect />
          <ModeToggle />
        </div>
      </div>
    </header>
  );
}
