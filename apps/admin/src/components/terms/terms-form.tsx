'use client';

import { useValidationErrors } from '@blueprint/i18n/use-validation-errors';
import { newTermsSchema, type NewTerms } from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type SubmitEvent,
} from 'react';
import { useForm, type FieldError as FormError } from 'react-hook-form';

import { Button } from '@blueprint/ui/components/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@blueprint/ui/components/field';
import { Input } from '@blueprint/ui/components/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@blueprint/ui/components/native-select';
import { Textarea } from '@blueprint/ui/components/textarea';

import { ConfirmDialog } from '@/components/reason-dialog';
import { publishTerms } from '@/lib/admin-api';
import { TERMS_PATH } from '@/lib/routes';

import { kindKey, TERMS_KINDS } from './terms-kinds';

const never = () => () => {};
/** The browser's time zone; the server cannot know it. */
const useTimeZone = () =>
  useSyncExternalStore(
    never,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => '',
  );

interface TextFieldProps extends ComponentProps<typeof Input> {
  id: string;
  label: string;
  error?: FormError;
  hint?: string;
}

const TextField = ({ id, label, error, hint, ...input }: TextFieldProps) => {
  const toErrors = useValidationErrors();
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        aria-invalid={!!error}
        aria-describedby={`${id}-hint ${id}-error`}
        {...input}
      />
      {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
      <FieldError id={`${id}-error`} errors={toErrors(error)} />
    </Field>
  );
};

interface SummaryProps {
  terms: NewTerms;
  timeZone: string;
}

const Summary = ({ terms, timeZone }: SummaryProps) => {
  const t = useTranslations();
  return (
    <div className="flex flex-col gap-2">
      <p>{t('termsForm.summary.final')}</p>
      <ul>
        <li>{t('termsForm.summary.kind', { kind: t(kindKey(terms.kind)) })}</li>
        <li>{t('termsForm.summary.version', { version: terms.version })}</li>
        <li>
          {terms.effectiveAt
            ? t('termsForm.summary.effectiveAt', {
                time: terms.effectiveAt.replace('T', ' '),
                timeZone,
              })
            : t('termsForm.summary.atOnce')}
        </li>
      </ul>
      {terms.required && <p>{t('termsForm.summary.consent')}</p>}
    </div>
  );
};

/** Writes a new version of the terms and publishes it once confirmed. */
export const TermsForm = () => {
  const t = useTranslations();
  const toErrors = useValidationErrors();
  const router = useRouter();
  const timeZone = useTimeZone();
  const [confirming, setConfirming] = useState<NewTerms | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<NewTerms>({
    resolver: zodResolver(newTermsSchema),
    defaultValues: {
      kind: 'TOS',
      version: '',
      title: '',
      content: '',
      contentUrl: '',
      required: true,
      effectiveAt: '',
    },
  });

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    const time = event.currentTarget.elements.namedItem('effectiveAt');
    if (time instanceof HTMLInputElement && time.validity.badInput) {
      // A half-filled time reads as empty, which would publish at once.
      event.preventDefault();
      setError('effectiveAt', {
        message: 'incompleteTime',
      });
      time.focus();
      return;
    }
    void handleSubmit((terms) => {
      setConfirming(terms);
      setIsOpen(true);
    })(event);
  };

  return (
    <form noValidate className="max-w-2xl" onSubmit={submit}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="kind">{t('fields.kind')}</FieldLabel>
          <NativeSelect id="kind" {...register('kind')}>
            {TERMS_KINDS.map(({ value, label }) => (
              <NativeSelectOption key={value} value={value}>
                {t(label)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <TextField
          id="version"
          label={t('fields.version')}
          error={errors.version}
          {...register('version')}
        />
        <TextField
          id="title"
          label={t('fields.title')}
          error={errors.title}
          {...register('title')}
        />
        <Field data-invalid={!!errors.content}>
          <FieldLabel htmlFor="content">{t('fields.content')}</FieldLabel>
          <Textarea
            id="content"
            rows={12}
            aria-invalid={!!errors.content}
            aria-describedby="content-error"
            {...register('content')}
          />
          <FieldError id="content-error" errors={toErrors(errors.content)} />
        </Field>
        <TextField
          id="contentUrl"
          label={t('termsForm.url')}
          type="url"
          error={errors.contentUrl}
          {...register('contentUrl')}
        />
        <Field orientation="horizontal">
          <input id="required" type="checkbox" {...register('required')} />
          <FieldLabel htmlFor="required">{t('termsForm.required')}</FieldLabel>
        </Field>
        <TextField
          id="effectiveAt"
          label={t('termsForm.effectiveAt')}
          type="datetime-local"
          hint={t('termsForm.effectiveAtHint', { timeZone })}
          error={errors.effectiveAt}
          {...register('effectiveAt')}
        />
        <Field>
          <Button type="submit">{t('termsForm.submit')}</Button>
        </Field>
      </FieldGroup>
      {confirming && (
        <ConfirmDialog
          open={isOpen}
          onOpenChange={setIsOpen}
          title={t('termsForm.confirmTitle')}
          description={<Summary terms={confirming} timeZone={timeZone} />}
          confirmLabel={t('termsForm.confirm')}
          action={() => publishTerms(confirming)}
          onDone={() => router.push(TERMS_PATH)}
        />
      )}
    </form>
  );
};
