'use client';

import { SignIn as SharedSignIn } from '@blueprint/app/sign-in';
import type { ReactNode } from 'react';

import { usePreferencesStore } from '@/providers/preferences-store-provider';

export const SignIn = ({
  passwordHint,
}: Readonly<{ passwordHint?: ReactNode }>) => {
  const lastEmail = usePreferencesStore((state) => state.lastEmail);
  const setLastEmail = usePreferencesStore((state) => state.setLastEmail);
  return (
    <SharedSignIn
      fallbackPath="/me"
      defaultEmail={lastEmail}
      passwordHint={passwordHint}
      onSignedIn={(values) => setLastEmail(values.email)}
    />
  );
};
