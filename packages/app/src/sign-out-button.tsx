'use client';

import { postSignOut } from '@blueprint/auth/client';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { Button } from '@blueprint/ui/components/button';

export function SignOutButton() {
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
        로그아웃
      </Button>
      {state === 'failed' ? (
        <p
          role="alert"
          className="absolute top-full right-0 z-10 mt-1 w-max max-w-64 rounded-md border bg-popover px-2 py-1 text-sm text-destructive shadow-sm"
        >
          로그아웃하지 못했습니다. 다시 시도해 주세요.
        </p>
      ) : null}
    </span>
  );
}
