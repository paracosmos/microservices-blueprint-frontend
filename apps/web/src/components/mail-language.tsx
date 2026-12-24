'use client';

import { changeMailLocale, fetchMe, ME_KEY } from '@blueprint/app/api';
import {
  isLocale,
  LOCALE_NAMES,
  LOCALES,
  type Locale,
} from '@blueprint/i18n/locales';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { Field, FieldError, FieldLabel } from '@blueprint/ui/components/field';
import {
  NativeSelect,
  NativeSelectOption,
} from '@blueprint/ui/components/native-select';

import { SECTION, SettingsSection } from '@/components/settings-section';

/** Picks the language of the member's mail and push; hidden when the backend keeps none. */
export function MailLanguage() {
  const t = useTranslations('mailLanguage');
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ME_KEY, queryFn: fetchMe });
  const change = useMutation({
    mutationFn: (locale: Locale) => changeMailLocale(locale),
    // A read under way would put the old language back.
    onMutate: () => queryClient.cancelQueries({ queryKey: ME_KEY }),
    onSuccess: (user) => queryClient.setQueryData(ME_KEY, user),
  });
  if (!me.data?.locale) {
    return null;
  }

  return (
    <SettingsSection
      value={SECTION.mailLanguage}
      title={t('title')}
      description={t('description')}
    >
      <Field>
        <FieldLabel htmlFor="mail-locale">{t('label')}</FieldLabel>
        <NativeSelect
          id="mail-locale"
          value={change.isPending ? change.variables : me.data.locale}
          aria-busy={change.isPending}
          onChange={({ target: { value } }) => {
            if (isLocale(value) && !change.isPending) {
              change.mutate(value);
            }
          }}
        >
          {LOCALES.map((locale) => (
            <NativeSelectOption key={locale} value={locale} lang={locale}>
              {LOCALE_NAMES[locale]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {change.isError ? <FieldError>{t('failed')}</FieldError> : null}
      </Field>
      {change.isSuccess ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t('saved')}
        </p>
      ) : null}
    </SettingsSection>
  );
}
