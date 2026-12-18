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
    <>
      <Button variant="outline" loading={state === 'leaving'} onClick={signOut}>
        로그아웃
      </Button>
      {state === 'failed' ? (
        <p role="alert" className="text-sm text-destructive">
          로그아웃하지 못했습니다. 다시 시도해 주세요.
        </p>
      ) : null}
    </>
  );
}
