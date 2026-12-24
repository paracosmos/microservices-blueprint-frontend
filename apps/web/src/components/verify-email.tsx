'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useRef, useSyncExternalStore } from 'react';

import { Button, buttonVariants } from '@blueprint/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@blueprint/ui/components/card';

import {
  confirmEmail,
  currentToken,
  dropToken,
  statusOf,
  watchToken,
} from '@/lib/email-verification';
import { METHODS_KEY } from '@/lib/identities';
import { ACCOUNT_PATH, signInHref, VERIFY_EMAIL_PATH } from '@/lib/routes';

function Step({
  message,
  alert = false,
  replacesButton = false,
  children,
}: Readonly<{
  message: string;
  alert?: boolean;
  /** Takes the focus that the pressed button had. */
  replacesButton?: boolean;
  children?: ReactNode;
}>) {
  const text = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (replacesButton) {
      text.current?.focus();
    }
  }, [replacesButton]);

  return (
    <>
      <p
        ref={text}
        tabIndex={-1}
        role={alert ? 'alert' : 'status'}
        className="text-sm text-muted-foreground outline-none"
      >
        {message}
      </p>
      {children}
    </>
  );
}

const AccountLink = () => {
  const t = useTranslations('verifyEmail');
  return (
    <Link href={ACCOUNT_PATH} className={buttonVariants()}>
      {t('toAccount')}
    </Link>
  );
};

/**
 * Confirms the mailed link only on a press, since mail scanners open links on their own,
 * and only for a signed-in member.
 */
export function VerifyEmail({ signedIn }: Readonly<{ signedIn: boolean }>) {
  const t = useTranslations('verifyEmail');
  const queryClient = useQueryClient();
  // undefined until the browser has read the address.
  const token = useSyncExternalStore(watchToken, currentToken, () => undefined);
  const confirm = useMutation({
    mutationFn: confirmEmail,
    onSuccess: (_, confirmed) => {
      dropToken(confirmed);
      return queryClient.invalidateQueries({ queryKey: METHODS_KEY });
    },
    onError: (error, refused) => {
      if (statusOf(error) === 400) {
        dropToken(refused);
      }
    },
  });

  // The outcome belongs to the token it was asked for; another link starts over.
  const settled = token === null || token === confirm.variables;
  const failure = settled && confirm.isError ? statusOf(confirm.error) : null;

  const step = () => {
    if (token === undefined) {
      return null;
    }
    if (settled && confirm.isSuccess) {
      return (
        <Step replacesButton message={t('done')}>
          <AccountLink />
        </Step>
      );
    }
    if (token === null || failure === 400) {
      return (
        <Step alert replacesButton={failure === 400} message={t('expired')}>
          <AccountLink />
        </Step>
      );
    }
    if (!signedIn || failure === 401) {
      return (
        <Step replacesButton={failure === 401} message={t('needsSignIn')}>
          <Link
            href={signInHref(VERIFY_EMAIL_PATH)}
            className={buttonVariants()}
          >
            {t('signIn')}
          </Link>
        </Step>
      );
    }
    return (
      <>
        {failure === null ? null : <Step alert message={t('unavailable')} />}
        <Button onClick={() => confirm.mutateAsync(token)}>
          {t(failure === null ? 'verify' : 'retry')}
        </Button>
      </>
    );
  };

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{step()}</CardContent>
    </Card>
  );
}
