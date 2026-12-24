'use client';

import {
  createSubmissionKey,
  postSignUp,
  safeNextPath,
  signUpErrorKey,
} from '@blueprint/auth/client';
import type { Locale } from '@blueprint/i18n/locales';
import type { SignUpRequest, Terms } from '@blueprint/schema';
import { useMutation } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { SignUpForm } from '@blueprint/ui/blocks/sign-up-form';
import { ACCOUNT_PATH, signInHref } from '@/lib/routes';
import { usePreferencesStore } from '@/providers/preferences-store-provider';

interface SignUpProps {
  /** The language `terms` were read in, which the consent is recorded with. */
  locale: Locale;
  terms: Terms[];
  originals?: Terms[];
}

/** Sign-up form wired to the BFF; on success it follows `?next=`, signed in. */
export function SignUp({ locale, terms, originals }: Readonly<SignUpProps>) {
  const t = useTranslations();
  const router = useRouter();
  const next = safeNextPath(useSearchParams().get('next'), ACCOUNT_PATH);
  const setLastEmail = usePreferencesStore((state) => state.setLastEmail);
  const [submission] = useState(createSubmissionKey);
  const signUp = useMutation({
    mutationFn: (values: SignUpRequest) =>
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
      originals={originals}
      pending={signUp.isPending || signUp.isSuccess}
      error={signUp.isError ? t(signUpErrorKey(signUp.error)) : null}
      onSubmit={(values) => signUp.mutateAsync({ ...values, locale })}
    />
  );
}
