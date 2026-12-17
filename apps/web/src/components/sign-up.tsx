'use client';

import {
  createSubmissionKey,
  postSignUp,
  safeNextPath,
  signUpErrorMessage,
} from '@blueprint/auth/client';
import type { SignUp as SignUpValues, Terms } from '@blueprint/schema';
import { useMutation } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRef } from 'react';

import { SignUpForm } from '@blueprint/ui/blocks/sign-up-form';
import { ACCOUNT_PATH, signInHref } from '@/lib/routes';
import { usePreferencesStore } from '@/providers/preferences-store-provider';

/** Sign-up form wired to the BFF; on success it follows `?next=`, signed in. */
export function SignUp({ terms }: Readonly<{ terms: Terms[] }>) {
  const router = useRouter();
  const next = safeNextPath(useSearchParams().get('next'), ACCOUNT_PATH);
  const setLastEmail = usePreferencesStore((state) => state.setLastEmail);
  const submission = useRef(createSubmissionKey());
  const signUp = useMutation({
    mutationFn: (values: SignUpValues) =>
      postSignUp(values, submission.current.keyFor(values)),
    onSuccess: ({ signedIn }, values) => {
      submission.current.reset();
      setLastEmail(values.email);
      router.replace(signedIn ? next : `${signInHref(next)}&joined=1`);
      router.refresh();
    },
  });

  return (
    <SignUpForm
      terms={terms}
      pending={signUp.isPending || signUp.isSuccess}
      error={signUp.isError ? signUpErrorMessage(signUp.error) : null}
      onSubmit={(values) => signUp.mutate(values)}
    />
  );
}
