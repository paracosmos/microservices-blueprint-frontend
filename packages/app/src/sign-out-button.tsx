'use client';

import { postSignOut } from '@blueprint/auth/client';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@blueprint/ui/components/button';

export function SignOutButton() {
  const t = useTranslations('signOut');
  const router = useRouter();
  const queryClient = useQueryClient();
  const [state, setState] = useState<'idle' | 'leaving' | 'failed'>('idle');

  async function signOut() {
    setState('idle');
    try {
      await postSignOut();
    } catch {
      setState('failed');
      return;
    }
    setState('leaving');
    queryClient.clear();
    router.replace('/signin');
    router.refresh();
  }

  return (
    <span className="relative inline-flex">
      <Button variant="outline" loading={state === 'leaving'} onClick={signOut}>
        {t('action')}
      </Button>
      {state === 'failed' ? (
        <p
          role="alert"
          className="absolute top-full right-0 z-10 mt-1 w-max max-w-64 rounded-md border bg-popover px-2 py-1 text-sm text-destructive shadow-sm"
        >
          {t('failed')}
        </p>
      ) : null}
    </span>
  );
}
