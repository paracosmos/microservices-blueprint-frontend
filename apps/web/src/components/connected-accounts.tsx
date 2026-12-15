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
import {
  fetchSignInMethods,
  IdentityError,
  METHODS_KEY,
  unlinkProvider,
} from '@/lib/identities';
import { codeErrorMessage } from '@/lib/mfa';

const LINK_ERRORS: Record<string, string> = {
  taken:
    'That account is already connected to another member, or another account of the same provider is connected here.',
  oauth: 'Connecting did not complete. Try again.',
  unavailable: 'Connecting is unavailable right now. Try again later.',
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

  const linkedLabel = providers.find(({ id }) => id === linked)?.label;
  const notice = lastWay
    ? 'This is your only way to sign in, so it cannot be disconnected.'
    : linkError
      ? (LINK_ERRORS[linkError] ?? LINK_ERRORS.unavailable)
      : linkedLabel
        ? `${linkedLabel} is connected. You can sign in with it now.`
        : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign-in methods</CardTitle>
        <CardDescription>
          {methods.data?.password
            ? 'You can sign in with your password and with any connected account.'
            : 'You sign in with the accounts connected here.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {methods.isError ? (
          <p className="text-sm text-destructive">
            Could not load the sign-in methods.
          </p>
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
                      {connected ? ' · connected' : ' · not connected'}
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
                      Disconnect
                    </Button>
                  ) : (
                    <a
                      href={linkPath}
                      className={buttonVariants({
                        variant: 'outline',
                        size: 'sm',
                      })}
                    >
                      Connect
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
          title={`Disconnect ${confirming?.label ?? ''}?`}
          description="You will no longer be able to sign in with this account."
          confirmLabel="Disconnect"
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
