'use client';

import { SignIn as SharedSignIn } from '@blueprint/app/sign-in';

import { usePreferencesStore } from '@/stores/preferences-store';

export function SignIn() {
  const { lastEmail, setLastEmail } = usePreferencesStore();
  return (
    <SharedSignIn
      fallbackPath="/me"
      defaultEmail={lastEmail}
      onSignedIn={(values) => setLastEmail(values.email)}
    />
  );
}
