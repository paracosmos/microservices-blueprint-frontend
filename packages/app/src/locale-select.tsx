'use client';

import {
  isLocale,
  LOCALE_NAMES,
  LOCALES,
  type Locale,
} from '@blueprint/i18n/locales';
import { setLocale } from '@blueprint/i18n/set-locale';
import { useRouter } from 'next/navigation';
import { LanguagesIcon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@blueprint/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@blueprint/ui/components/dropdown-menu';

/** Picks the language of the screens on this device; mail follows the account instead. */
export const LocaleSelect = () => {
  const t = useTranslations('language');
  const locale: Locale = useLocale();
  const router = useRouter();
  const pick = (value: unknown) => {
    if (isLocale(value) && value !== locale) {
      setLocale(value);
      router.refresh();
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            aria-label={`${t('label')}: ${LOCALE_NAMES[locale]}`}
          />
        }
      >
        <LanguagesIcon className="sm:hidden" />
        <span className="max-sm:hidden">{LOCALE_NAMES[locale]}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={locale} onValueChange={pick}>
          {LOCALES.map((option) => (
            <DropdownMenuRadioItem
              closeOnClick
              key={option}
              value={option}
              lang={option}
            >
              {LOCALE_NAMES[option]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
