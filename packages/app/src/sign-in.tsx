'use client';

import {
  postSignIn,
  safeNextPath,
  signInErrorMessage,
} from '@blueprint/auth/client';
import type { SignIn as SignInValues } from '@blueprint/schema';
import { useMutation } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';

import {
  SignInForm,
  type SignInFormProps,
} from '@blueprint/ui/blocks/sign-in-form';

interface SignInProps extends Pick<
  SignInFormProps,
  'title' | 'description' | 'defaultEmail'
> {
  /** Where to go after sign-in when the URL has no safe `next`. */
  fallbackPath?: string;
  onSignedIn?: (values: SignInValues) => void;
}

/** Sign-in form wired to the BFF; on success it follows `?next=`. */
export function SignIn({
  fallbackPath = '/',
  onSignedIn,
  ...formProps
}: SignInProps) {
  const router = useRouter();
  const next = safeNextPath(useSearchParams().get('next'), fallbackPath);
  const signIn = useMutation({
    mutationFn: postSignIn,
    onSuccess: (_, values) => {
      onSignedIn?.(values);
      router.replace(next);
      router.refresh();
    },
  });

  return (
    <SignInForm
      key={formProps.defaultEmail}
      {...formProps}
      pending={signIn.isPending}
      error={signIn.isError ? signInErrorMessage(signIn.error) : null}
      onSubmit={(values) => signIn.mutate(values)}
    />
  );
}
