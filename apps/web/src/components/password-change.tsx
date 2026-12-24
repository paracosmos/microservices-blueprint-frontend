'use client';

import { useValidationErrors } from '@blueprint/i18n/use-validation-errors';
import {
  cleanCodeInput,
  isOneTimeCode,
  newPasswordSchema,
  ONE_TIME_CODE_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@blueprint/ui/components/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@blueprint/ui/components/field';
import { Input } from '@blueprint/ui/components/input';
import { useInFlight } from '@blueprint/ui/hooks/use-in-flight';

import { SECTION, SettingsSection } from '@/components/settings-section';
import {
  changePassword,
  fetchSignInMethods,
  IdentityError,
  METHODS_KEY,
  PROBLEM,
} from '@/lib/identities';
import { stepUpErrorKey } from '@/lib/mfa';

const changeFormSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'currentPasswordRequired')
      .max(PASSWORD_MAX_LENGTH, 'passwordTooLong'),
    newPassword: newPasswordSchema,
    confirmation: z.string(),
    mfaCode: z.string(),
  })
  .refine(({ newPassword, confirmation }) => newPassword === confirmation, {
    path: ['confirmation'],
    message: 'passwordMismatch',
  });
type ChangeForm = z.infer<typeof changeFormSchema>;

/** The message key for a change the backend refused. */
export const changeErrorKey = (error: unknown) => {
  const status = error instanceof IdentityError ? error.status : 0;
  if (status === 403 && error instanceof IdentityError) {
    if (error.type === PROBLEM.wrongPassword) {
      return 'passwordChange.errors.wrongPassword';
    }
    return stepUpErrorKey(error);
  }
  switch (status) {
    case 400:
      return 'passwordChange.errors.length';
    case 429:
      return 'passwordChange.errors.tooManyTries';
    case 503:
      return 'passwordChange.errors.sessionsLeft';
    default:
      return 'passwordChange.errors.failed';
  }
};

/**
 * Changes the password of a member who signs in with one. With two-step sign-in on, the backend
 * also asks for a fresh one-time code. Every session ends.
 */
export function PasswordChange() {
  const t = useTranslations();
  const toErrors = useValidationErrors();
  const methods = useQuery({
    queryKey: METHODS_KEY,
    queryFn: fetchSignInMethods,
  });
  const needsCode = methods.data?.totpEnabled === true;
  const form = useForm<ChangeForm>({
    resolver: zodResolver(changeFormSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmation: '',
      mfaCode: '',
    },
  });
  const change = useMutation({
    mutationFn: changePassword,
    onSuccess: () => form.reset(),
  });
  const { errors } = form.formState;
  const lock = useInFlight();

  if (!methods.data?.password) {
    return null;
  }

  return (
    <SettingsSection
      value={SECTION.password}
      title={t('passwordChange.title')}
      description={t('passwordChange.description')}
    >
      <form
        method="post"
        noValidate
        aria-label={t('passwordChange.title')}
        onSubmit={lock.guard(
          form.handleSubmit((values) => {
            if (needsCode && !isOneTimeCode(values.mfaCode)) {
              form.setError('mfaCode', { message: 'oneTimeCode' });
              return;
            }
            return change.mutateAsync({
              currentPassword: values.currentPassword,
              newPassword: values.newPassword,
              mfaCode: needsCode ? values.mfaCode.trim() : undefined,
            });
          }),
        )}
      >
        <FieldGroup>
          <Field data-invalid={!!errors.currentPassword}>
            <FieldLabel htmlFor="current-password">
              {t('passwordChange.current')}
            </FieldLabel>
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              aria-invalid={!!errors.currentPassword}
              {...form.register('currentPassword')}
            />
            <FieldError errors={toErrors(errors.currentPassword)} />
          </Field>
          <Field data-invalid={!!errors.newPassword}>
            <FieldLabel htmlFor="new-password">
              {t('passwordChange.new')}
            </FieldLabel>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              aria-invalid={!!errors.newPassword}
              {...form.register('newPassword')}
            />
            <FieldDescription>
              {t('passwordChange.hint', { min: PASSWORD_MIN_LENGTH })}
            </FieldDescription>
            <FieldError errors={toErrors(errors.newPassword)} />
          </Field>
          <Field data-invalid={!!errors.confirmation}>
            <FieldLabel htmlFor="new-password-confirmation">
              {t('passwordChange.confirmation')}
            </FieldLabel>
            <Input
              id="new-password-confirmation"
              type="password"
              autoComplete="new-password"
              aria-invalid={!!errors.confirmation}
              {...form.register('confirmation')}
            />
            <FieldError errors={toErrors(errors.confirmation)} />
          </Field>
          {needsCode ? (
            <Field data-invalid={!!errors.mfaCode}>
              <FieldLabel htmlFor="change-mfa-code">
                {t('passwordChange.mfaCode')}
              </FieldLabel>
              <Input
                id="change-mfa-code"
                autoComplete="one-time-code"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={ONE_TIME_CODE_MAX_LENGTH}
                aria-invalid={!!errors.mfaCode}
                {...form.register('mfaCode', {
                  setValueAs: (value: string) => cleanCodeInput(value),
                })}
              />
              <FieldError errors={toErrors(errors.mfaCode)} />
            </Field>
          ) : null}
          {change.isError ? (
            <FieldError>
              {t(changeErrorKey(change.error), {
                min: PASSWORD_MIN_LENGTH,
                max: PASSWORD_MAX_LENGTH,
              })}
            </FieldError>
          ) : null}
          {change.isSuccess ? (
            <p role="status" className="text-sm text-muted-foreground">
              {t('passwordChange.done')}
            </p>
          ) : null}
          <Field>
            <Button type="submit" loading={lock.pending}>
              {t('passwordChange.title')}
            </Button>
          </Field>
        </FieldGroup>
      </form>
    </SettingsSection>
  );
}
