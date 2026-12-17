'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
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

const AccountLink = () => (
  <Link href={ACCOUNT_PATH} className={buttonVariants()}>
    내 계정으로 가기
  </Link>
);

/**
 * Confirms the mailed link only on a press, since mail scanners open links on their own,
 * and only for a signed-in member.
 */
export function VerifyEmail({ signedIn }: Readonly<{ signedIn: boolean }>) {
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
        <Step replacesButton message="이메일이 인증되었습니다.">
          <AccountLink />
        </Step>
      );
    }
    if (token === null || failure === 400) {
      return (
        <Step
          alert
          replacesButton={failure === 400}
          message="링크가 만료되었거나 이 계정의 링크가 아닙니다. 내 계정에서 다시 보내 주세요."
        >
          <AccountLink />
        </Step>
      );
    }
    if (!signedIn || failure === 401) {
      return (
        <Step
          replacesButton={failure === 401}
          message="아직 인증되지 않았습니다. 가입한 계정으로 로그인한 뒤 인증하기를 눌러 주세요."
        >
          <Link
            href={signInHref(VERIFY_EMAIL_PATH)}
            className={buttonVariants()}
          >
            로그인하고 인증하기
          </Link>
        </Step>
      );
    }
    return (
      <>
        {failure === null ? null : (
          <Step
            alert
            message="지금은 인증할 수 없습니다. 잠시 후 다시 시도해 주세요."
          />
        )}
        <Button
          disabled={confirm.isPending}
          onClick={() => confirm.mutate(token)}
        >
          {failure === null ? '인증하기' : '다시 시도'}
        </Button>
      </>
    );
  };

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>이메일 인증</CardTitle>
        <CardDescription>
          가입한 이메일 주소가 본인의 것인지 확인합니다.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">{step()}</CardContent>
    </Card>
  );
}
