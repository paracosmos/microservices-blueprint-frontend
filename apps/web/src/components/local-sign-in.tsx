'use client';

import { useValidationErrors } from '@blueprint/i18n/use-validation-errors';
import {
  cleanCodeInput,
  isOneTimeCode,
  newPasswordSchema,
  ONE_TIME_CODE_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  resetCodeSchema,
} from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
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

import {
  IdentityError,
  linkLocal,
  METHODS_KEY,
  sendLocalCode,
} from '@/lib/identities';
import { HELD_KEY, stepUpErrorKey } from '@/lib/mfa';

const localFormSchema = z
  .object({
    code: resetCodeSchema,
    password: newPasswordSchema,
    confirmation: z.string(),
    mfaCode: z.string(),
  })
  .refine(({ password, confirmation }) => password === confirmation, {
    path: ['confirmation'],
    message: 'passwordMismatch',
  });
type LocalFormInput = z.input<typeof localFormSchema>;
type LocalForm = z.output<typeof localFormSchema>;

const statusOf = (error: unknown) =>
  error instanceof IdentityError ? error.status : 0;

/** The message key for a code that was not sent. */
export const sendErrorKey = (error: unknown) => {
  switch (statusOf(error)) {
    case 409:
      return 'localSignIn.errors.alreadyLinked';
    case 429:
      return 'localSignIn.errors.codeJustSent';
    default:
      return 'localSignIn.errors.sendFailed';
  }
};

/** The message key for a link the backend refused. */
export const linkErrorKey = (error: unknown) => {
  if (error instanceof IdentityError && error.status === 403) {
    return stepUpErrorKey(error);
  }
  switch (statusOf(error)) {
    case 400:
      return 'localSignIn.errors.wrongCode';
    case 409:
      return 'localSignIn.errors.alreadyLinked';
    case 423:
      return HELD_KEY;
    case 429:
      return 'mfaErrors.tooManyCodes';
    default:
      return 'localSignIn.errors.linkFailed';
  }
};

interface LocalSignInProps {
  /** The member has two-step sign-in on: linking needs a fresh one-time code. */
  needsCode: boolean;
  /** Called once the backend has linked it. */
  onLinked?: () => void;
}

/**
 * Adds an email and password sign-in (the `local` identity) to an account made with Google or
 * GitHub: a code mailed to the account address, then the new password.
 */
export function LocalSignIn({
  needsCode,
  onLinked,
}: Readonly<LocalSignInProps>) {
  const t = useTranslations();
  const toErrors = useValidationErrors();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const openButton = useRef<HTMLButtonElement>(null);
  const sendButton = useRef<HTMLButtonElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (open) {
      opened.current = true;
      sendButton.current?.focus();
    } else if (opened.current) {
      openButton.current?.focus();
    }
  }, [open]);
  const send = useMutation({ mutationFn: sendLocalCode });
  const link = useMutation({
    mutationFn: linkLocal,
    onSuccess: () => {
      onLinked?.();
      return queryClient.invalidateQueries({ queryKey: METHODS_KEY });
    },
  });
  const form = useForm<LocalFormInput, unknown, LocalForm>({
    resolver: zodResolver(localFormSchema),
    defaultValues: { code: '', password: '', confirmation: '', mfaCode: '' },
  });
  const { errors } = form.formState;
  const lock = useInFlight();

  if (!open) {
    return (
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm">
          {t('connectedAccounts.local')}
          <span className="text-muted-foreground">
            {` · ${t('connectedAccounts.notConnected')}`}
          </span>
        </span>
        <Button
          ref={openButton}
          variant="outline"
          size="sm"
          onClick={() => {
            send.reset();
            link.reset();
            form.reset();
            setOpen(true);
          }}
        >
          {t('connectedAccounts.connect')}
        </Button>
      </div>
    );
  }

  return (
    <form
      method="post"
      noValidate
      aria-label={t('localSignIn.form')}
      onSubmit={lock.guard(
        form.handleSubmit((values) => {
          if (needsCode && !isOneTimeCode(values.mfaCode)) {
            form.setError('mfaCode', { message: 'oneTimeCode' });
            return;
          }
          return link.mutateAsync({
            code: values.code,
            password: values.password,
            mfaCode: needsCode ? values.mfaCode.trim() : undefined,
          });
        }),
      )}
    >
      <FieldGroup>
        <Field>
          <FieldDescription>{t('localSignIn.description')}</FieldDescription>
          <Button
            ref={sendButton}
            type="button"
            variant="outline"
            onClick={() => send.mutateAsync()}
          >
            {t(send.isSuccess ? 'localSignIn.resend' : 'localSignIn.getCode')}
          </Button>
          {send.isSuccess ? (
            <FieldDescription role="status">
              {t('localSignIn.sent')}
            </FieldDescription>
          ) : null}
          {send.isError ? (
            <FieldError>{t(sendErrorKey(send.error))}</FieldError>
          ) : null}
        </Field>
        <Field data-invalid={!!errors.code}>
          <FieldLabel htmlFor="local-code">
            {t('localSignIn.mailedCode')}
          </FieldLabel>
          <Input
            id="local-code"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={!!errors.code}
            {...form.register('code')}
          />
          <FieldError errors={toErrors(errors.code)} />
        </Field>
        <Field data-invalid={!!errors.password}>
          <FieldLabel htmlFor="local-password">
            {t('localSignIn.password')}
          </FieldLabel>
          <Input
            id="local-password"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...form.register('password')}
          />
          <FieldDescription>
            {t('localSignIn.passwordHint', { min: PASSWORD_MIN_LENGTH })}
          </FieldDescription>
          <FieldError errors={toErrors(errors.password)} />
        </Field>
        <Field data-invalid={!!errors.confirmation}>
          <FieldLabel htmlFor="local-confirmation">
            {t('localSignIn.confirmation')}
          </FieldLabel>
          <Input
            id="local-confirmation"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.confirmation}
            {...form.register('confirmation')}
          />
          <FieldError errors={toErrors(errors.confirmation)} />
        </Field>
        {needsCode ? (
          <Field data-invalid={!!errors.mfaCode}>
            <FieldLabel htmlFor="local-mfa-code">
              {t('localSignIn.mfaCode')}
            </FieldLabel>
            <Input
              id="local-mfa-code"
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
        {link.isError ? (
          <FieldError>{t(linkErrorKey(link.error))}</FieldError>
        ) : null}
        <Field orientation="horizontal">
          <Button type="submit" loading={lock.pending}>
            {t('localSignIn.submit')}
          </Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            {t('localSignIn.cancel')}
          </Button>
        </Field>
      </FieldGroup>
    </form>
  );
}
