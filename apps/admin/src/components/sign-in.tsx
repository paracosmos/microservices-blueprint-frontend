'use client';

import {
  postSignIn,
  safeNextPath,
  signInErrorMessage,
} from '@blueprint/auth/client';
import { useMutation } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';

import { SignInForm } from '@blueprint/ui/blocks/sign-in-form';

export function SignIn() {
  const router = useRouter();
  const next = safeNextPath(useSearchParams().get('next'));
  const signIn = useMutation({
    mutationFn: postSignIn,
    onSuccess: () => {
      router.replace(next);
      router.refresh();
    },
  });

  return (
    <SignInForm
      title="Admin sign in"
      description="Only accounts with the admin role can continue."
      pending={signIn.isPending}
      error={signIn.isError ? signInErrorMessage(signIn.error) : null}
      onSubmit={(values) => signIn.mutate(values)}
    />
  );
}
