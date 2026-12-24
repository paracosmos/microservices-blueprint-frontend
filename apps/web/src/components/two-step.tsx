'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toDataURL } from 'qrcode';
import { useState, type SubmitEvent } from 'react';

import { Button } from '@blueprint/ui/components/button';
import { Input } from '@blueprint/ui/components/input';
import { Label } from '@blueprint/ui/components/label';
import { useInFlight } from '@blueprint/ui/hooks/use-in-flight';

import { ConfirmWithCode } from '@/components/confirm-with-code';
import { RecoveryCodes } from '@/components/recovery-codes';
import { SECTION, SettingsSection } from '@/components/settings-section';
import { fetchSignInMethods, METHODS_KEY } from '@/lib/identities';
import {
  activateTotp,
  codeErrorKey,
  disableTotp,
  regenerateRecoveryCodes,
  setupErrorKey,
  startTotpSetup,
} from '@/lib/mfa';

const onlyDigits = (value: string) => value.replace(/\D/g, '').slice(0, 6);

/**
 * Two-step sign-in with an authenticator app (TOTP, RFC 6238): set it up with a QR code, keep the
 * recovery codes it hands out once, make new ones, or turn it off.
 */
export function TwoStep() {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const methods = useQuery({
    queryKey: METHODS_KEY,
    queryFn: fetchSignInMethods,
  });
  const [code, setCode] = useState('');
  const [turningOff, setTurningOff] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const [shownCodes, setShownCodes] = useState<string[] | null>(null);
  const activateLock = useInFlight();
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
    <SettingsSection
      value={SECTION.twoStep}
      title={t('twoStep.title')}
      description={t(enabled ? 'twoStep.on' : 'twoStep.off')}
    >
      {enabled && shownCodes ? (
        <RecoveryCodes codes={shownCodes} onDone={() => setShownCodes(null)} />
      ) : null}
      {enabled ? (
        <>
          <p className="text-sm">
            {t('twoStep.codesLeft', { count: codesLeft })}
            {codesLeft <= 3 ? ` ${t('twoStep.codesLow')}` : null}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                renew.reset();
                setRenewing(true);
              }}
            >
              {t('twoStep.renew')}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                disable.reset();
                setTurningOff(true);
              }}
            >
              {t('twoStep.turnOff')}
            </Button>
          </div>
        </>
      ) : setup.data ? (
        <form
          noValidate
          className="flex flex-col gap-3"
          onSubmit={activateLock.guard(
            (event: SubmitEvent<HTMLFormElement>) => {
              event.preventDefault();
              return activate.mutateAsync(code);
            },
          )}
        >
          <p className="text-sm">{t('twoStep.scan')}</p>
          {qr.data ? (
            // A data: URL made in the browser; next/image adds nothing here.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qr.data}
              alt={t('twoStep.qrAlt')}
              width={192}
              height={192}
              className="rounded-md bg-white"
            />
          ) : null}
          <p className="text-xs text-muted-foreground">
            {t.rich('twoStep.secret', {
              key: () => (
                <code className="font-mono break-all">{setup.data.secret}</code>
              ),
            })}
          </p>
          <div className="flex flex-col gap-2">
            <Label htmlFor="totp-code">{t('twoStep.code')}</Label>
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
              {t(codeErrorKey(activate.error))}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button
              type="submit"
              loading={activateLock.pending}
              disabled={code.length !== 6}
            >
              {t('twoStep.activate')}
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
              {t('twoStep.cancel')}
            </Button>
          </div>
        </form>
      ) : (
        <Button
          variant="outline"
          className="self-start"
          onClick={() => setup.mutateAsync()}
        >
          {t('twoStep.setUp')}
        </Button>
      )}
      {setup.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t(setupErrorKey(setup.error))}
        </p>
      ) : null}
      <ConfirmWithCode
        open={turningOff}
        onOpenChange={setTurningOff}
        title={t('twoStep.turnOffTitle')}
        description={t('twoStep.turnOffDescription')}
        confirmLabel={t('twoStep.turnOff')}
        needsCode
        pending={disable.isPending}
        error={disable.isError ? t(codeErrorKey(disable.error)) : null}
        onConfirm={(value) => value && disable.mutateAsync(value)}
      />
      <ConfirmWithCode
        open={renewing}
        onOpenChange={setRenewing}
        title={t('twoStep.renewTitle')}
        description={t('twoStep.renewDescription')}
        confirmLabel={t('twoStep.renewConfirm')}
        destructive={false}
        needsCode
        pending={renew.isPending}
        error={renew.isError ? t(codeErrorKey(renew.error)) : null}
        onConfirm={(value) => value && renew.mutateAsync(value)}
      />
    </SettingsSection>
  );
}
