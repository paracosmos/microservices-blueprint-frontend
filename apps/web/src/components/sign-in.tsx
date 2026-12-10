'use client';

import { SignIn as SharedSignIn } from '@blueprint/app/sign-in';

import { usePreferencesStore } from '@/providers/preferences-store-provider';

export const SignIn = () => {
  const lastEmail = usePreferencesStore((state) => state.lastEmail);
  const setLastEmail = usePreferencesStore((state) => state.setLastEmail);
  return (
    <SharedSignIn
      fallbackPath="/me"
      defaultEmail={lastEmail}
      onSignedIn={(values) => setLastEmail(values.email)}
    />
  );
};
