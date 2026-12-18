'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Button, buttonVariants } from '@blueprint/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@blueprint/ui/components/card';

import { ConfirmWithCode } from '@/components/confirm-with-code';
import { LocalSignIn } from '@/components/local-sign-in';
import { UnverifiedEmail } from '@/components/unverified-email';
import {
  fetchSignInMethods,
  IdentityError,
  METHODS_KEY,
  unlinkProvider,
} from '@/lib/identities';
import { codeErrorMessage, HELD_MESSAGE } from '@/lib/mfa';

const LINK_ERRORS: Record<string, string> = {
  taken:
    '이 계정은 다른 회원에게 이미 연결되어 있거나, 같은 서비스의 다른 계정이 이미 연결되어 있습니다.',
  held: HELD_MESSAGE,
  oauth: '연결을 완료하지 못했습니다. 다시 시도해 주세요.',
  unavailable: '지금은 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.',
};

/** What the last change on this card did, the most urgent first. */
const noticeOf = ({
  lastWay,
  localLinked,
  linkError,
  linkedLabel,
}: {
  lastWay: boolean;
  localLinked: boolean;
  linkError?: string;
  linkedLabel?: string;
}): string | null => {
  if (lastWay) {
    return '유일한 로그인 수단이라 연결을 해제할 수 없습니다.';
  }
  if (localLinked) {
    return '이메일·비밀번호 로그인이 연결되었습니다.';
  }
  if (linkError) {
    return LINK_ERRORS[linkError] ?? LINK_ERRORS.unavailable ?? null;
  }
  return linkedLabel
    ? `${linkedLabel} 계정이 연결되었습니다. 이제 이 계정으로 로그인할 수 있습니다.`
    : null;
};

/** A provider this site offers, prepared on the server. */
export interface ProviderOption {
  /** Lower-case name the backend uses: "google", "github". */
  id: string;
  label: string;
  /** Where connecting starts. */
  linkPath: string;
}

interface ConnectedAccountsProps {
  providers: ProviderOption[];
  /** `linked` from the link callback. */
  linked?: string;
  /** `link_error` from the link callback. */
  linkError?: string;
}

/** The member's ways to sign in: connect or disconnect each provider, never the last way. */
export function ConnectedAccounts({
  providers,
  linked,
  linkError,
}: ConnectedAccountsProps) {
  const queryClient = useQueryClient();
  const methods = useQuery({
    queryKey: METHODS_KEY,
    queryFn: fetchSignInMethods,
  });
  const [confirming, setConfirming] = useState<ProviderOption | null>(null);
  const [localLinked, setLocalLinked] = useState(false);
  const unlink = useMutation({
    mutationFn: unlinkProvider,
    onSuccess: () => {
      setConfirming(null);
      return queryClient.invalidateQueries({ queryKey: METHODS_KEY });
    },
  });
  const lastWay =
    unlink.error instanceof IdentityError && unlink.error.status === 409;
  const totpEnabled = methods.data?.totpEnabled === true;

  const notice = noticeOf({
    lastWay,
    localLinked,
    linkError,
    linkedLabel: providers.find(({ id }) => id === linked)?.label,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>로그인 수단</CardTitle>
        <CardDescription>
          {methods.data?.password
            ? '비밀번호와 연결된 계정으로 로그인할 수 있습니다.'
            : '아래 연결된 계정으로 로그인합니다.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {methods.isError ? (
          <p className="text-sm text-destructive">
            로그인 수단을 불러오지 못했습니다.
          </p>
        ) : null}
        {methods.data?.password && methods.data.emailVerified === false ? (
          <UnverifiedEmail />
        ) : null}
        {methods.data?.password ? (
          <span className="text-sm">
            이메일·비밀번호
            <span className="text-muted-foreground"> · 연결됨</span>
          </span>
        ) : null}
        {methods.data && !methods.data.password ? (
          <LocalSignIn
            needsCode={totpEnabled}
            onLinked={() => setLocalLinked(true)}
          />
        ) : null}
        {methods.data
          ? providers.map(({ id, label, linkPath }) => {
              const connected = methods.data.providers.includes(id);
              return (
                <div
                  key={id}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="text-sm">
                    {label}
                    <span className="text-muted-foreground">
                      {connected ? ' · 연결됨' : ' · 연결 안 됨'}
                    </span>
                  </span>
                  {connected ? (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={unlink.isPending}
                      onClick={() => {
                        unlink.reset();
                        setConfirming({ id, label, linkPath });
                      }}
                    >
                      연결 해제
                    </Button>
                  ) : (
                    <a
                      href={linkPath}
                      className={buttonVariants({
                        variant: 'outline',
                        size: 'sm',
                      })}
                    >
                      연결
                    </a>
                  )}
                </div>
              );
            })
          : null}
        {notice ? (
          <p role="status" className="text-sm text-muted-foreground">
            {notice}
          </p>
        ) : null}
        <ConfirmWithCode
          open={confirming !== null && !lastWay}
          onOpenChange={(open) => {
            if (!open) {
              setConfirming(null);
            }
          }}
          title={`${confirming?.label ?? ''} 연결을 해제할까요?`}
          description="이 계정으로는 더 이상 로그인할 수 없습니다."
          confirmLabel="연결 해제"
          needsCode={totpEnabled}
          offerSetup={methods.data?.totpAvailable === true}
          pending={unlink.isPending}
          error={
            unlink.isError && !lastWay ? codeErrorMessage(unlink.error) : null
          }
          onConfirm={(code) =>
            confirming && unlink.mutate({ provider: confirming.id, code })
          }
        />
      </CardContent>
    </Card>
  );
}
