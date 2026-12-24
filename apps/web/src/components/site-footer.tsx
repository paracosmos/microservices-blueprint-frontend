import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { PRIVACY_PATH, TERMS_PATH } from '@/lib/legal';

export function SiteFooter() {
  const t = useTranslations('pages');
  return (
    <footer className="border-t">
      <nav className="mx-auto flex max-w-5xl gap-4 px-4 py-6 text-sm text-muted-foreground">
        <Link href={PRIVACY_PATH} className="hover:text-foreground">
          {t('privacy')}
        </Link>
        <Link href={TERMS_PATH} className="hover:text-foreground">
          {t('terms')}
        </Link>
      </nav>
    </footer>
  );
}
