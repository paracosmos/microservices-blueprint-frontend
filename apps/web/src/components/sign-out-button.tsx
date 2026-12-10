'use client';

import { postSignOut } from '@blueprint/auth/client';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import { Button } from '@blueprint/ui/components/button';

export function SignOutButton() {
  const router = useRouter();
  const queryClient = useQueryClient();

  async function signOut() {
    await postSignOut();
    queryClient.clear();
    router.replace('/signin');
    router.refresh();
  }

  return (
    <Button variant="outline" onClick={signOut}>
      Sign out
    </Button>
  );
}
