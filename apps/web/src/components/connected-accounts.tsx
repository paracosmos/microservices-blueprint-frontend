'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button, buttonVariants } from '@blueprint/ui/components/button';

import { ConfirmWithCode } from '@/components/confirm-with-code';
import { LocalSignIn } from '@/components/local-sign-in';
import { UnverifiedEmail } from '@/components/unverified-email';
import { SECTION, SettingsSection } from '@/components/settings-section';
import {
  fetchSignInMethods,
  IdentityError,
  METHODS_KEY,
  unlinkProvider,
} from '@/lib/identities';
import { codeErrorKey, HELD_KEY } from '@/lib/mfa';

const LINK_ERRORS = {
  taken: 'connectedAccounts.errors.taken',
  held: HELD_KEY,
  oauth: 'connectedAccounts.errors.oauth',
  unavailable: 'connectedAccounts.errors.unavailable',
} as const;

const linkErrorKey = (error: string) =>
  Object.hasOwn(LINK_ERRORS, error)
    ? LINK_ERRORS[error as keyof typeof LINK_ERRORS]
    : LINK_ERRORS.unavailable;

/** The message key for what the last change on this card did, the most urgent first. */
const noticeOf = ({
  lastWay,
  localLinked,
  linkError,
  isLinked,
}: {
  lastWay: boolean;
  localLinked: boolean;
  linkError?: string;
  isLinked: boolean;
}) => {
  if (lastWay) {
    return 'connectedAccounts.lastWay';
  }
  if (localLinked) {
    return 'connectedAccounts.localLinked';
  }
  if (linkError) {
    return linkErrorKey(linkError);
  }
  return isLinked ? 'connectedAccounts.linked' : null;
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
  const t = useTranslations();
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

  const linkedLabel = providers.find(({ id }) => id === linked)?.label;
  const notice = noticeOf({
    lastWay,
    localLinked,
    linkError,
    isLinked: linkedLabel !== undefined,
  });

  return (
    <SettingsSection
      value={SECTION.signIn}
      title={t('connectedAccounts.title')}
      attention={
        methods.isError ||
        (methods.data?.password === true &&
          methods.data.emailVerified === false)
      }
      description={t(
        methods.data?.password
          ? 'connectedAccounts.withPassword'
          : 'connectedAccounts.withoutPassword',
      )}
    >
      {methods.isError ? (
        <p className="text-sm text-destructive">
          {t('connectedAccounts.loadFailed')}
        </p>
      ) : null}
      {methods.data?.password && methods.data.emailVerified === false ? (
        <UnverifiedEmail />
      ) : null}
      {methods.data?.password ? (
        <span className="text-sm">
          {t('connectedAccounts.local')}
          <span className="text-muted-foreground">
            {` · ${t('connectedAccounts.connected')}`}
          </span>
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
              <div key={id} className="flex items-center justify-between gap-3">
                <span className="text-sm">
                  {label}
                  <span className="text-muted-foreground">
                    {` · ${t(connected ? 'connectedAccounts.connected' : 'connectedAccounts.notConnected')}`}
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
                    {t('connectedAccounts.disconnect')}
                  </Button>
                ) : (
                  <a
                    href={linkPath}
                    className={buttonVariants({
                      variant: 'outline',
                      size: 'sm',
                    })}
                  >
                    {t('connectedAccounts.connect')}
                  </a>
                )}
              </div>
            );
          })
        : null}
      {notice ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t(notice, { provider: linkedLabel ?? '' })}
        </p>
      ) : null}
      <ConfirmWithCode
        open={confirming !== null && !lastWay}
        onOpenChange={(open) => {
          if (!open) {
            setConfirming(null);
          }
        }}
        title={t('connectedAccounts.confirmTitle', {
          provider: confirming?.label ?? '',
        })}
        description={t('connectedAccounts.confirmDescription')}
        confirmLabel={t('connectedAccounts.disconnect')}
        needsCode={totpEnabled}
        offerSetup={methods.data?.totpAvailable === true}
        pending={unlink.isPending}
        error={
          unlink.isError && !lastWay ? t(codeErrorKey(unlink.error)) : null
        }
        onConfirm={(code) =>
          confirming && unlink.mutateAsync({ provider: confirming.id, code })
        }
      />
    </SettingsSection>
  );
}
