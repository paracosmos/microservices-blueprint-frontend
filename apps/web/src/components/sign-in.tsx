'use client';

import {
  postSignIn,
  safeNextPath,
  signInErrorMessage,
} from '@blueprint/auth/client';
import type { SignIn as SignInValues } from '@blueprint/schema';
import { useMutation } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';

import { SignInForm } from '@blueprint/ui/blocks/sign-in-form';

import { usePreferencesStore } from '@/stores/preferences-store';

export function SignIn() {
  const router = useRouter();
  const next = safeNextPath(useSearchParams().get('next'), '/me');
  const { lastEmail, setLastEmail } = usePreferencesStore();
  const signIn = useMutation({
    mutationFn: postSignIn,
    onSuccess: (_, values: SignInValues) => {
      setLastEmail(values.email);
      router.replace(next);
      router.refresh();
    },
  });

  return (
    <SignInForm
      key={lastEmail}
      defaultEmail={lastEmail}
      pending={signIn.isPending}
      error={signIn.isError ? signInErrorMessage(signIn.error) : null}
      onSubmit={(values) => signIn.mutate(values)}
    />
  );
}
