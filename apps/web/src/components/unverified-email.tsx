'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { Button } from '@blueprint/ui/components/button';

import {
  sendErrorKey,
  sendVerificationMail,
  statusOf,
} from '@/lib/email-verification';
import { METHODS_KEY } from '@/lib/identities';

/** Tells the member that their email is not verified yet, and mails a new link. */
export function UnverifiedEmail() {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const send = useMutation({
    mutationFn: sendVerificationMail,
    onError: (error) => {
      // Verified meanwhile, for example in another tab.
      if (statusOf(error) === 409) {
        return queryClient.invalidateQueries({ queryKey: METHODS_KEY });
      }
    },
  });
  const failed = send.isError && statusOf(send.error) !== 409;
  const message = failed
    ? t(sendErrorKey(send.error))
    : send.isSuccess && t('unverifiedEmail.sent');

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm">{t('unverifiedEmail.label')}</span>
        <Button variant="outline" size="sm" onClick={() => send.mutateAsync()}>
          {t('unverifiedEmail.send')}
        </Button>
      </div>
      {/* Always there, so screen readers announce the text that appears in it. */}
      <p role="status" className="text-sm text-muted-foreground">
        {message}
      </p>
    </div>
  );
}
