'use client';

import { useValidationErrors } from '@blueprint/i18n/use-validation-errors';
import { signInSchema, type SignIn } from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';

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
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@blueprint/ui/components/field';
import { Input } from '@blueprint/ui/components/input';
import { useInFlight } from '@blueprint/ui/hooks/use-in-flight';

interface SignInFormProps {
  title?: string;
  description?: string;
  defaultEmail?: string;
  /** Error from the last attempt, shown above the submit button. */
  error?: string | null;
  pending?: boolean;
  /** Shown under the password field, such as a link for a forgotten password. */
  passwordHint?: ReactNode;
  /** A returned promise keeps the form locked until it settles. */
  onSubmit: (values: SignIn) => unknown;
}

/** Email and password sign-in card, after the shadcn/ui login-01 block. */
function SignInForm({
  title,
  description,
  defaultEmail = '',
  error,
  pending = false,
  passwordHint,
  onSubmit,
}: SignInFormProps) {
  const t = useTranslations('signInForm');
  const toErrors = useValidationErrors();
  const form = useForm<SignIn>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: defaultEmail, password: '' },
  });
  const { errors } = form.formState;
  const lock = useInFlight();

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>{title ?? t('title')}</CardTitle>
        <CardDescription>{description ?? t('description')}</CardDescription>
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
                {...form.register('email')}
              />
              <FieldError errors={toErrors(errors.email)} />
            </Field>
            <Field data-invalid={!!errors.password}>
              <FieldLabel htmlFor="password">{t('password')}</FieldLabel>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                aria-invalid={!!errors.password}
                {...form.register('password')}
              />
              <FieldError errors={toErrors(errors.password)} />
              {passwordHint}
            </Field>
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

export { SignInForm, type SignInFormProps };
