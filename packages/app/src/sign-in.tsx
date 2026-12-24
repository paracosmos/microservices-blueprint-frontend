'use client';

import {
  isMfaExpired,
  mfaErrorKey,
  postMfaCode,
  postSignIn,
  safeNextPath,
  signInErrorKey,
} from '@blueprint/auth/client';
import type { SignIn as SignInValues } from '@blueprint/schema';
import { useMutation } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { OneTimeCodeForm } from '@blueprint/ui/blocks/one-time-code-form';
import {
  SignInForm,
  type SignInFormProps,
} from '@blueprint/ui/blocks/sign-in-form';

interface SignInProps extends Pick<
  SignInFormProps,
  'title' | 'description' | 'defaultEmail' | 'passwordHint'
> {
  /** Where to go after sign-in when the URL has no safe `next`. */
  fallbackPath?: string;
  onSignedIn?: (values: SignInValues) => void;
}

/**
 * Sign-in form wired to the BFF; on success it follows `?next=`. A member with two-step sign-in
 * on is asked for a one-time code next; `?mfa=1` (after a provider sign-in) starts at that step.
 */
export function SignIn({
  fallbackPath = '/',
  onSignedIn,
  ...formProps
}: SignInProps) {
  const t = useTranslations();
  const router = useRouter();
  const query = useSearchParams();
  const next = safeNextPath(query.get('next'), fallbackPath);
  const [needsCode, setNeedsCode] = useState(query.get('mfa') === '1');
  const finish = () => {
    router.replace(next);
    router.refresh();
  };
  const signIn = useMutation({
    mutationFn: postSignIn,
    onSuccess: ({ mfaRequired }, values) => {
      onSignedIn?.(values);
      if (mfaRequired) {
        setNeedsCode(true);
      } else {
        finish();
      }
    },
  });
  const verify = useMutation({
    mutationFn: postMfaCode,
    onSuccess: finish,
  });

  if (needsCode) {
    return (
      <OneTimeCodeForm
        pending={verify.isPending || verify.isSuccess}
        error={verify.isError ? t(mfaErrorKey(verify.error)) : null}
        onSubmit={(code) => verify.mutateAsync(code)}
        onCancel={
          verify.isError && isMfaExpired(verify.error)
            ? () => {
                verify.reset();
                signIn.reset();
                setNeedsCode(false);
              }
            : undefined
        }
      />
    );
  }

  return (
    <SignInForm
      key={formProps.defaultEmail}
      {...formProps}
      pending={signIn.isPending || signIn.isSuccess}
      error={signIn.isError ? t(signInErrorKey(signIn.error)) : null}
      onSubmit={(values) => signIn.mutateAsync(values)}
    />
  );
}
