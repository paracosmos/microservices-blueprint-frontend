'use client';

import {
  createSubmissionKey,
  postSignUp,
  safeNextPath,
  signUpErrorKey,
} from '@blueprint/auth/client';
import type { SignUp as SignUpValues, Terms } from '@blueprint/schema';
import { useMutation } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { SignUpForm } from '@blueprint/ui/blocks/sign-up-form';
import { ACCOUNT_PATH, signInHref } from '@/lib/routes';
import { usePreferencesStore } from '@/providers/preferences-store-provider';

/** Sign-up form wired to the BFF; on success it follows `?next=`, signed in. */
export function SignUp({ terms }: Readonly<{ terms: Terms[] }>) {
  const t = useTranslations();
  const router = useRouter();
  const next = safeNextPath(useSearchParams().get('next'), ACCOUNT_PATH);
  const setLastEmail = usePreferencesStore((state) => state.setLastEmail);
  const [submission] = useState(createSubmissionKey);
  const signUp = useMutation({
    mutationFn: (values: SignUpValues) =>
      postSignUp(values, submission.keyFor(values)),
    onSuccess: ({ signedIn }, values) => {
      submission.reset();
      setLastEmail(values.email);
      router.replace(signedIn ? next : `${signInHref(next)}&joined=1`);
      router.refresh();
    },
  });

  return (
    <SignUpForm
      terms={terms}
      pending={signUp.isPending || signUp.isSuccess}
      error={signUp.isError ? t(signUpErrorKey(signUp.error)) : null}
      onSubmit={(values) => signUp.mutateAsync(values)}
    />
  );
}
