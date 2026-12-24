'use client';

import { DEFAULT_LOCALE } from '@blueprint/i18n/locales';
import { useValidationErrors } from '@blueprint/i18n/use-validation-errors';
import {
  PASSWORD_MIN_LENGTH,
  signUpSchema,
  type SignUp,
  type Terms,
} from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useMemo, useState, type ReactNode } from 'react';
import { useController, useForm, type Control } from 'react-hook-form';

import { Button } from '@blueprint/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@blueprint/ui/components/card';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@blueprint/ui/components/field';
import { Input } from '@blueprint/ui/components/input';
import { useInFlight } from '@blueprint/ui/hooks/use-in-flight';

interface SignUpFormProps {
  /** Terms versions in effect; without any, the form asks for no agreement. */
  terms?: Terms[];
  /** The same versions in the original language, for those shown in a translation. */
  originals?: Terms[];
  /** Error from the last attempt, shown above the submit button. */
  error?: string | null;
  pending?: boolean;
  /** A returned promise keeps the form locked until it settles. */
  onSubmit: (values: SignUp) => unknown;
}

const withRequiredTerms = (terms: Terms[]) =>
  signUpSchema.extend({
    agreedTermsIds: signUpSchema.shape.agreedTermsIds.refine(
      (ids) => terms.every(({ id, required }) => !required || ids.includes(id)),
      'requiredTerms',
    ),
  });

const isWebUrl = (url: string | null | undefined): url is string =>
  !!url && /^https?:\/\//i.test(url);

const checkboxClass = 'size-4 shrink-0 accent-primary';

/** The title of a version for a text, read in its own language. */
const titleOf = ({ title, locale }: Terms) => ({
  title,
  name: (text: ReactNode) => <span lang={locale}>{text}</span>,
});

const termsTextClass =
  'mt-1.5 rounded-lg border p-2 wrap-anywhere whitespace-pre-wrap';

/** Says that the original applies, and shows it. */
function OriginalTerms({ original }: Readonly<{ original?: Terms }>) {
  const t = useTranslations('signUpForm');
  return (
    <div className="pl-6 text-xs text-muted-foreground">
      <p>{t('originalApplies')}</p>
      {original ? (
        <details className="mt-1.5">
          <summary className="w-fit cursor-pointer">
            {t('readOriginal')}
          </summary>
          <div lang={original.locale} className={termsTextClass}>
            {original.content}
          </div>
        </details>
      ) : null}
    </div>
  );
}

/** Agreement to each terms version, with the text the member agrees to. */
function TermsAgreement({
  terms,
  originals,
  control,
}: Readonly<{
  terms: Terms[];
  originals: Terms[];
  control: Control<SignUp>;
}>) {
  const t = useTranslations('signUpForm');
  const toErrors = useValidationErrors();
  const {
    field: { value: agreed, onChange, onBlur, ref },
    fieldState: { error },
  } = useController({ control, name: 'agreedTermsIds' });
  const isMissing = (item: Terms) => item.required && !agreed.includes(item.id);
  // A failed submit focuses the first item that still needs agreement.
  const focusIndex = Math.max(0, terms.findIndex(isMissing));
  const toggle = (id: string, checked: boolean) =>
    onChange(
      checked ? [...agreed, id] : agreed.filter((other) => other !== id),
    );

  return (
    <FieldSet
      className="min-w-0"
      aria-describedby={error ? 'terms-error' : undefined}
    >
      <FieldLegend variant="label">{t('terms')}</FieldLegend>
      {terms.length > 1 ? (
        <FieldLabel>
          <input
            type="checkbox"
            className={checkboxClass}
            checked={agreed.length === terms.length}
            onChange={(event) =>
              onChange(event.target.checked ? terms.map(({ id }) => id) : [])
            }
            onBlur={onBlur}
          />
          <span>{t('agreeToAll')}</span>
        </FieldLabel>
      ) : null}
      {terms.map((item, index) => (
        <div key={item.id} className="flex flex-col gap-1.5">
          <FieldLabel>
            <input
              ref={index === focusIndex ? ref : undefined}
              type="checkbox"
              className={checkboxClass}
              checked={agreed.includes(item.id)}
              aria-invalid={!!error && isMissing(item)}
              onChange={(event) => toggle(item.id, event.target.checked)}
              onBlur={onBlur}
            />
            <span>
              {t.rich(
                item.required ? 'requiredItem' : 'optionalItem',
                titleOf(item),
              )}
            </span>
          </FieldLabel>
          <details className="pl-6 text-xs text-muted-foreground">
            <summary className="w-fit cursor-pointer">
              {t.rich('readTerms', titleOf(item))}
            </summary>
            <div lang={item.locale} className={termsTextClass}>
              {item.content}
            </div>
            {isWebUrl(item.contentUrl) ? (
              <a
                href={item.contentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-block underline"
              >
                {t.rich('openTerms', titleOf(item))}
              </a>
            ) : null}
          </details>
          {item.locale && item.locale !== DEFAULT_LOCALE ? (
            <OriginalTerms
              original={originals.find(({ id }) => id === item.id)}
            />
          ) : null}
        </div>
      ))}
      <FieldError id="terms-error" errors={toErrors(error)} />
    </FieldSet>
  );
}

/** Sign-up card for a local account: email, password, nickname and terms. */
function SignUpForm({
  terms = [],
  originals = [],
  error,
  pending = false,
  onSubmit,
}: SignUpFormProps) {
  const t = useTranslations('signUpForm');
  const toErrors = useValidationErrors();
  const schema = useMemo(() => withRequiredTerms(terms), [terms]);
  const [isPasswordShown, setIsPasswordShown] = useState(false);
  const form = useForm<SignUp>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: '',
      password: '',
      nickname: '',
      agreedTermsIds: [],
    },
  });
  const { errors } = form.formState;
  const lock = useInFlight();

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          method="post"
          noValidate
          onSubmit={lock.guard(form.handleSubmit(onSubmit))}
        >
          <FieldGroup>
            <Field data-invalid={!!errors.email}>
              <FieldLabel htmlFor="email">{t('email')}</FieldLabel>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'email-error' : undefined}
                {...form.register('email')}
              />
              <FieldError id="email-error" errors={toErrors(errors.email)} />
            </Field>
            <Field data-invalid={!!errors.password}>
              <FieldLabel htmlFor="password">{t('password')}</FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="password"
                  type={isPasswordShown ? 'text' : 'password'}
                  autoComplete="new-password"
                  aria-invalid={!!errors.password}
                  aria-describedby={
                    errors.password
                      ? 'password-hint password-error'
                      : 'password-hint'
                  }
                  {...form.register('password')}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="text-foreground"
                  aria-label={t('showPassword')}
                  aria-pressed={isPasswordShown}
                  onClick={() => setIsPasswordShown((shown) => !shown)}
                >
                  {t('show')}
                </Button>
              </div>
              <FieldDescription id="password-hint">
                {t('passwordHint', { min: PASSWORD_MIN_LENGTH })}
              </FieldDescription>
              <FieldError
                id="password-error"
                errors={toErrors(errors.password)}
              />
            </Field>
            <Field data-invalid={!!errors.nickname}>
              <FieldLabel htmlFor="nickname">{t('nickname')}</FieldLabel>
              <Input
                id="nickname"
                autoComplete="nickname"
                aria-invalid={!!errors.nickname}
                aria-describedby={
                  errors.nickname ? 'nickname-error' : undefined
                }
                {...form.register('nickname')}
              />
              <FieldError
                id="nickname-error"
                errors={toErrors(errors.nickname)}
              />
            </Field>
            {terms.length > 0 ? (
              <TermsAgreement
                terms={terms}
                originals={originals}
                control={form.control}
              />
            ) : null}
            {error ? <FieldError>{error}</FieldError> : null}
            <Field>
              <Button type="submit" loading={pending || lock.pending}>
                {t('submit')}
              </Button>
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}

export { SignUpForm, type SignUpFormProps };
