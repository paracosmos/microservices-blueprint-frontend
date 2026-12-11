'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { Button, buttonVariants } from '@blueprint/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@blueprint/ui/components/card';

import {
  fetchSignInMethods,
  IdentityError,
  unlinkProvider,
} from '@/lib/identities';

const METHODS_KEY = ['auth', 'identities'] as const;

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
  const unlink = useMutation({
    mutationFn: unlinkProvider,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: METHODS_KEY }),
  });

  const linkedLabel = providers.find(({ id }) => id === linked)?.label;
  const notice = unlink.isError
    ? unlink.error instanceof IdentityError && unlink.error.status === 409
      ? 'This is your only way to sign in, so it cannot be disconnected.'
      : 'Something went wrong. Try again.'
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
                      onClick={() => unlink.mutate(id)}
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
      </CardContent>
    </Card>
  );
}
