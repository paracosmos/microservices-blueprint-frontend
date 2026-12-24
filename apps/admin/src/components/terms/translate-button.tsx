'use client';

import {
  LOCALE_NAMES,
  LOCALES,
  DEFAULT_LOCALE,
  type Locale,
} from '@blueprint/i18n/locales';
import {
  newTermsTranslationSchema,
  type AdminTerms,
  type NewTermsTranslation,
} from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useForm } from 'react-hook-form';

import { FieldGroup } from '@blueprint/ui/components/field';

import { ActionButton } from '@/components/reason-dialog';
import { translateTerms } from '@/lib/admin-api';

import { ContentField, TextField } from './terms-fields';
import { kindKey } from './terms-kinds';

interface TranslateButtonProps {
  terms: AdminTerms;
  locale: Locale;
}

/** Writes the translation of a version into one language. */
const TranslateButton = ({ terms, locale }: TranslateButtonProps) => {
  const t = useTranslations();
  const id = useId();
  const {
    register,
    getValues,
    formState: { errors, isValid },
  } = useForm<NewTermsTranslation>({
    mode: 'onTouched',
    resolver: zodResolver(newTermsTranslationSchema),
    defaultValues: { locale, title: '', content: '' },
  });
  const names = {
    language: LOCALE_NAMES[locale],
    kind: t(kindKey(terms.kind)),
    version: terms.version,
  };

  return (
    <ActionButton
      label={t('translateTerms.label', names)}
      accessibleLabel={t('translateTerms.named', names)}
      title={t('translateTerms.named', names)}
      description={t('translateTerms.final')}
      ready={isValid}
      action={() => translateTerms(terms.id, getValues())}
    >
      <FieldGroup>
        <details className="text-sm">
          <summary className="cursor-pointer">
            {t('translateTerms.original')}
          </summary>
          <p
            lang={DEFAULT_LOCALE}
            className="max-h-40 overflow-y-auto py-2 whitespace-pre-wrap"
          >
            {terms.title}
            {'\n\n'}
            {terms.content}
          </p>
        </details>
        <TextField
          id={`${id}-title`}
          label={t('fields.title')}
          lang={locale}
          error={errors.title}
          {...register('title')}
        />
        <ContentField
          id={`${id}-content`}
          label={t('fields.content')}
          lang={locale}
          rows={6}
          className="max-h-60"
          error={errors.content}
          {...register('content')}
        />
      </FieldGroup>
    </ActionButton>
  );
};

/** The languages a version is translated into, and a button for each one it lacks. */
export const Translations = ({ terms }: { terms: AdminTerms }) => {
  const { translations } = terms;
  if (!translations) {
    return null;
  }
  return (
    <span className="flex flex-wrap items-center gap-2">
      {LOCALES.filter((locale) => locale !== DEFAULT_LOCALE).map((locale) =>
        translations.includes(locale) ? (
          <span key={locale} lang={locale}>
            {LOCALE_NAMES[locale]}
          </span>
        ) : (
          <TranslateButton key={locale} terms={terms} locale={locale} />
        ),
      )}
    </span>
  );
};
