'use client';

import {
  passwordResetErrorKey,
  postPasswordResetConfirm,
  postPasswordResetRequest,
} from '@blueprint/auth/client';
import { useValidationErrors } from '@blueprint/i18n/use-validation-errors';
import {
  newPasswordSchema,
  PASSWORD_MIN_LENGTH,
  passwordResetRequestSchema,
  resetCodeSchema,
  type PasswordResetRequest,
} from '@blueprint/schema';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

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
} from '@blueprint/ui/components/field';
import { Input } from '@blueprint/ui/components/input';
import { useInFlight } from '@blueprint/ui/hooks/use-in-flight';

import { PASSWORD_CHANGED_PATH } from '@/lib/routes';

/** The backends mail one address at most once a minute; the rest is for the mail they send in the background. */
const RESEND_MS = 65_000;

const newPasswordFormSchema = z
  .object({
    code: resetCodeSchema,
    newPassword: newPasswordSchema,
    confirmation: z.string(),
  })
  .refine(({ newPassword, confirmation }) => newPassword === confirmation, {
    path: ['confirmation'],
    message: 'passwordMismatch',
  });
type NewPasswordForm = z.infer<typeof newPasswordFormSchema>;

/** One address, however it is typed; the backends compare them the same way. */
const addressOf = (email: string) => email.trim().toLowerCase();

/** Seconds until `deadline`, counting down. */
function useSecondsUntil(deadline: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => {
      setNow(Date.now());
      if (Date.now() >= deadline) {
        clearInterval(timer);
      }
    };
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [deadline]);
  // `now` can be older than a deadline that was just set.
  return Math.min(
    Math.max(0, Math.ceil((deadline - now) / 1000)),
    RESEND_MS / 1000,
  );
}

interface EmailStepProps {
  defaultEmail: string;
  /** Providers are on: a member who signed up with one has no password to reset. */
  hasSocialSignIn: boolean;
  error: string | null;
  pending: boolean;
  onSubmit: (values: PasswordResetRequest) => unknown;
}

function EmailStep({
  defaultEmail,
  hasSocialSignIn,
  error,
  pending,
  onSubmit,
}: Readonly<EmailStepProps>) {
  const t = useTranslations('passwordReset');
  const toErrors = useValidationErrors();
  const form = useForm<PasswordResetRequest>({
    resolver: zodResolver(passwordResetRequestSchema),
    defaultValues: { email: defaultEmail },
  });
  const { errors } = form.formState;
  const lock = useInFlight();

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <CardDescription>
          {t(hasSocialSignIn ? 'descriptionSocial' : 'description')}
        </CardDescription>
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
                // Only on the way back from the code step, not when the page opens.
                autoFocus={defaultEmail !== ''}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'email-error' : undefined}
                {...form.register('email')}
              />
              <FieldError id="email-error" errors={toErrors(errors.email)} />
            </Field>
            {error ? <FieldError>{error}</FieldError> : null}
            <Field>
              <Button type="submit" loading={pending || lock.pending}>
                {t('getCode')}
              </Button>
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}

interface NewPasswordStepProps {
  /** When another code may be asked for, in epoch milliseconds. */
  resendAt: number;
  error: string | null;
  pending: boolean;
  resending: boolean;
  /** Another code was asked for since this step opened. */
  resent: boolean;
  onSubmit: (values: NewPasswordForm) => unknown;
  onResend: () => unknown;
  onBack: () => void;
}

function NewPasswordStep({
  resendAt,
  error,
  pending,
  resending,
  resent,
  onSubmit,
  onResend,
  onBack,
}: Readonly<NewPasswordStepProps>) {
  const t = useTranslations('passwordReset');
  const toErrors = useValidationErrors();
  const form = useForm<NewPasswordForm>({
    resolver: zodResolver(newPasswordFormSchema),
    defaultValues: { code: '', newPassword: '', confirmation: '' },
  });
  const { errors } = form.formState;
  const lock = useInFlight();
  const secondsLeft = useSecondsUntil(resendAt);
  const busy = pending || resending;
  const sent = resent ? 'resent' : 'sent';

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>{t('newTitle')}</CardTitle>
        <CardDescription id="code-sent" role="status">
          {t(resending ? 'requesting' : sent)}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          method="post"
          noValidate
          onSubmit={lock.guard(form.handleSubmit(onSubmit))}
        >
          <FieldGroup>
            <Field data-invalid={!!errors.code}>
              <FieldLabel htmlFor="code">{t('code')}</FieldLabel>
              <Input
                id="code"
                autoComplete="one-time-code"
                autoCapitalize="characters"
                spellCheck={false}
                autoFocus
                aria-invalid={!!errors.code}
                aria-describedby={
                  errors.code ? 'code-sent code-error' : 'code-sent'
                }
                {...form.register('code')}
              />
              <FieldError id="code-error" errors={toErrors(errors.code)} />
            </Field>
            <Field data-invalid={!!errors.newPassword}>
              <FieldLabel htmlFor="new-password">{t('newPassword')}</FieldLabel>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                aria-invalid={!!errors.newPassword}
                aria-describedby={
                  errors.newPassword
                    ? 'new-password-hint new-password-error'
                    : 'new-password-hint'
                }
                {...form.register('newPassword')}
              />
              <FieldDescription id="new-password-hint">
                {t('hint', { min: PASSWORD_MIN_LENGTH })}
              </FieldDescription>
              <FieldError
                id="new-password-error"
                errors={toErrors(errors.newPassword)}
              />
            </Field>
            <Field data-invalid={!!errors.confirmation}>
              <FieldLabel htmlFor="confirmation">
                {t('confirmation')}
              </FieldLabel>
              <Input
                id="confirmation"
                type="password"
                autoComplete="new-password"
                aria-invalid={!!errors.confirmation}
                aria-describedby={
                  errors.confirmation ? 'confirmation-error' : undefined
                }
                {...form.register('confirmation')}
              />
              <FieldError
                id="confirmation-error"
                errors={toErrors(errors.confirmation)}
              />
            </Field>
            {error ? <FieldError>{error}</FieldError> : null}
            <Field>
              <Button
                type="submit"
                loading={pending || lock.pending}
                disabled={resending}
              >
                {t('submit')}
              </Button>
              <Button
                type="button"
                variant="outline"
                loading={resending}
                disabled={pending || secondsLeft > 0}
                onClick={onResend}
              >
                {secondsLeft > 0
                  ? t('resendIn', { seconds: secondsLeft })
                  : t('resend')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={onBack}
              >
                {t('changeEmail')}
              </Button>
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}

/** Resets a forgotten password: a code by mail, then a new password. The address and code stay in this component. */
export function PasswordReset({
  hasSocialSignIn = false,
}: Readonly<{ hasSocialSignIn?: boolean }>) {
  const t = useTranslations();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<'email' | 'password'>('email');
  const [resent, setResent] = useState(false);
  const [resendAt, setResendAt] = useState<Record<string, number>>({});

  const confirm = useMutation({
    mutationFn: postPasswordResetConfirm,
    onSuccess: () => router.replace(PASSWORD_CHANGED_PATH),
  });
  const request = useMutation({
    mutationFn: postPasswordResetRequest,
    onSuccess: (_, values) => {
      setResendAt((known) => ({
        ...known,
        [addressOf(values.email)]: Date.now() + RESEND_MS,
      }));
      setResent(step === 'password');
      setStep('password');
    },
  });

  const askForCode = (values: PasswordResetRequest) => {
    setEmail(values.email);
    confirm.reset();
    if (Date.now() < (resendAt[addressOf(values.email)] ?? 0)) {
      // The backend would drop it: the code it just mailed still counts.
      request.reset();
      setResent(false);
      setStep('password');
      return;
    }
    return request.mutateAsync(values);
  };
  const failed = request.error ?? confirm.error;
  const error = failed ? t(passwordResetErrorKey(failed)) : null;

  if (step === 'email') {
    return (
      <EmailStep
        defaultEmail={email}
        hasSocialSignIn={hasSocialSignIn}
        pending={request.isPending}
        error={error}
        onSubmit={askForCode}
      />
    );
  }
  return (
    <NewPasswordStep
      resendAt={resendAt[addressOf(email)] ?? 0}
      pending={confirm.isPending || confirm.isSuccess}
      resending={request.isPending}
      resent={resent}
      error={error}
      onSubmit={({ code, newPassword }) => {
        request.reset();
        return confirm.mutateAsync({ email, code, newPassword });
      }}
      onResend={() => askForCode({ email })}
      onBack={() => {
        request.reset();
        confirm.reset();
        setStep('email');
      }}
    />
  );
}
