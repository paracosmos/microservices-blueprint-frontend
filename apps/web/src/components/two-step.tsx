'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toDataURL } from 'qrcode';
import { useState } from 'react';

import { Button } from '@blueprint/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@blueprint/ui/components/card';
import { Input } from '@blueprint/ui/components/input';
import { Label } from '@blueprint/ui/components/label';

import {
  ConfirmWithCode,
  TWO_STEP_ANCHOR,
} from '@/components/confirm-with-code';
import { RecoveryCodes } from '@/components/recovery-codes';
import { fetchSignInMethods, METHODS_KEY } from '@/lib/identities';
import {
  activateTotp,
  codeErrorMessage,
  disableTotp,
  regenerateRecoveryCodes,
  setupErrorMessage,
  startTotpSetup,
} from '@/lib/mfa';

const onlyDigits = (value: string) => value.replace(/\D/g, '').slice(0, 6);

/**
 * Two-step sign-in with an authenticator app (TOTP, RFC 6238): set it up with a QR code, keep the
 * recovery codes it hands out once, make new ones, or turn it off.
 */
export function TwoStep() {
  const queryClient = useQueryClient();
  const methods = useQuery({
    queryKey: METHODS_KEY,
    queryFn: fetchSignInMethods,
  });
  const [code, setCode] = useState('');
  const [turningOff, setTurningOff] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const [shownCodes, setShownCodes] = useState<string[] | null>(null);
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: METHODS_KEY });

  const setup = useMutation({ mutationFn: startTotpSetup });
  const qr = useQuery({
    queryKey: ['auth', 'totp-qr', setup.data?.otpauthUri],
    queryFn: () =>
      toDataURL(setup.data?.otpauthUri ?? '', { margin: 1, width: 192 }),
    enabled: !!setup.data,
    staleTime: Infinity,
    gcTime: 0,
  });
  const activate = useMutation({
    mutationFn: activateTotp,
    onSuccess: (codes) => {
      setup.reset();
      setCode('');
      setShownCodes(codes);
      return refresh();
    },
  });
  const renew = useMutation({
    mutationFn: regenerateRecoveryCodes,
    onSuccess: (codes) => {
      setRenewing(false);
      setShownCodes(codes);
      return refresh();
    },
  });
  const disable = useMutation({
    mutationFn: disableTotp,
    onSuccess: () => {
      setTurningOff(false);
      setShownCodes(null);
      return refresh();
    },
  });

  if (!methods.data?.totpAvailable) {
    return null;
  }
  const enabled = methods.data.totpEnabled === true;
  const codesLeft = methods.data.recoveryCodesLeft ?? 0;

  return (
    <Card id={TWO_STEP_ANCHOR}>
      <CardHeader>
        <CardTitle>2단계 인증</CardTitle>
        <CardDescription>
          {enabled
            ? '사용 중입니다. 로그인, 계정 연결 해제, 2단계 인증 해제 때 인증 앱의 코드나 복구 코드를 입력합니다.'
            : '사용하지 않습니다. 켜면 로그인할 때마다 인증 앱(Google OTP 등)의 코드를 추가로 입력합니다.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {enabled && shownCodes ? (
          <RecoveryCodes
            codes={shownCodes}
            onDone={() => setShownCodes(null)}
          />
        ) : null}
        {enabled ? (
          <>
            <p className="text-sm">
              남은 복구 코드: {codesLeft}개
              {codesLeft <= 3
                ? ' (얼마 남지 않았습니다. 새로 만들어 두세요.)'
                : null}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  renew.reset();
                  setRenewing(true);
                }}
              >
                복구 코드 새로 만들기
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  disable.reset();
                  setTurningOff(true);
                }}
              >
                해제
              </Button>
            </div>
          </>
        ) : setup.data ? (
          <form
            noValidate
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              activate.mutate(code);
            }}
          >
            <p className="text-sm">
              인증 앱으로 QR 코드를 스캔한 뒤 앱에 표시된 6자리 코드를 입력해
              주세요.
            </p>
            {qr.data ? (
              // A data: URL made in the browser; next/image adds nothing here.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qr.data}
                alt="인증 앱 등록용 QR 코드"
                width={192}
                height={192}
                className="rounded-md bg-white"
              />
            ) : null}
            <p className="text-xs text-muted-foreground">
              스캔할 수 없다면 이 키를 직접 입력하세요:{' '}
              <code className="font-mono break-all">{setup.data.secret}</code>
            </p>
            <div className="flex flex-col gap-2">
              <Label htmlFor="totp-code">인증 코드</Label>
              <Input
                id="totp-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                aria-invalid={activate.isError}
                onChange={(event) => setCode(onlyDigits(event.target.value))}
              />
            </div>
            {activate.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {codeErrorMessage(activate.error)}
              </p>
            ) : null}
            <div className="flex gap-2">
              <Button
                type="submit"
                disabled={activate.isPending || code.length !== 6}
              >
                사용
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setup.reset();
                  activate.reset();
                  setCode('');
                }}
              >
                취소
              </Button>
            </div>
          </form>
        ) : (
          <Button
            variant="outline"
            className="self-start"
            disabled={setup.isPending}
            onClick={() => setup.mutate()}
          >
            설정
          </Button>
        )}
        {setup.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {setupErrorMessage(setup.error)}
          </p>
        ) : null}
        <ConfirmWithCode
          open={turningOff}
          onOpenChange={setTurningOff}
          title="2단계 인증을 해제할까요?"
          description="해제하면 비밀번호나 연결된 계정만으로 로그인됩니다."
          confirmLabel="해제"
          needsCode
          pending={disable.isPending}
          error={disable.isError ? codeErrorMessage(disable.error) : null}
          onConfirm={(value) => value && disable.mutate(value)}
        />
        <ConfirmWithCode
          open={renewing}
          onOpenChange={setRenewing}
          title="복구 코드를 새로 만들까요?"
          description="새 코드를 만들면 지금까지의 복구 코드는 모두 쓸 수 없게 됩니다."
          confirmLabel="새로 만들기"
          destructive={false}
          needsCode
          pending={renew.isPending}
          error={renew.isError ? codeErrorMessage(renew.error) : null}
          onConfirm={(value) => value && renew.mutate(value)}
        />
      </CardContent>
    </Card>
  );
}
