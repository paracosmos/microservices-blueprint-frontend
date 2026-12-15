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
import { fetchSignInMethods, METHODS_KEY } from '@/lib/identities';
import {
  activateTotp,
  codeErrorMessage,
  disableTotp,
  startTotpSetup,
} from '@/lib/mfa';

const onlyDigits = (value: string) => value.replace(/\D/g, '').slice(0, 6);

/** Two-step sign-in with an authenticator app (TOTP, RFC 6238): set it up with a QR code, or turn it off. */
export function TwoStep() {
  const queryClient = useQueryClient();
  const methods = useQuery({
    queryKey: METHODS_KEY,
    queryFn: fetchSignInMethods,
  });
  const [code, setCode] = useState('');
  const [turningOff, setTurningOff] = useState(false);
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
    onSuccess: () => {
      setup.reset();
      setCode('');
      return refresh();
    },
  });
  const disable = useMutation({
    mutationFn: disableTotp,
    onSuccess: () => {
      setTurningOff(false);
      return refresh();
    },
  });

  if (!methods.data?.totpAvailable) {
    return null;
  }
  const enabled = methods.data.totpEnabled === true;

  return (
    <Card id={TWO_STEP_ANCHOR}>
      <CardHeader>
        <CardTitle>Two-step verification</CardTitle>
        <CardDescription>
          {enabled
            ? 'On. Signing in, disconnecting an account and turning this off ask for a code from your authenticator app.'
            : 'Off. Add a code from an authenticator app (Google Authenticator and others) to every sign-in.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {enabled ? (
          <Button
            variant="outline"
            className="self-start"
            onClick={() => {
              disable.reset();
              setTurningOff(true);
            }}
          >
            Turn off
          </Button>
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
              Scan this code with your authenticator app, then enter the 6-digit
              code it shows.
            </p>
            {qr.data ? (
              // A data: URL made in the browser; next/image adds nothing here.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qr.data}
                alt="QR code for your authenticator app"
                width={192}
                height={192}
                className="rounded-md bg-white"
              />
            ) : null}
            <p className="text-xs text-muted-foreground">
              Cannot scan? Enter this key instead:{' '}
              <code className="font-mono break-all">{setup.data.secret}</code>
            </p>
            <div className="flex flex-col gap-2">
              <Label htmlFor="totp-code">Code</Label>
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
                Turn on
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
                Cancel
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
            Set up
          </Button>
        )}
        {setup.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Could not start the setup. Try again.
          </p>
        ) : null}
        <ConfirmWithCode
          open={turningOff}
          onOpenChange={setTurningOff}
          title="Turn off two-step verification?"
          description="Sign-in will need only your password or connected account."
          confirmLabel="Turn off"
          needsCode
          pending={disable.isPending}
          error={disable.isError ? codeErrorMessage(disable.error) : null}
          onConfirm={(value) => value && disable.mutate(value)}
        />
      </CardContent>
    </Card>
  );
}
