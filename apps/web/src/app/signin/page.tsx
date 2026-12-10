import { Suspense } from 'react';

import { SignIn } from '@/components/sign-in';

export default function SignInPage() {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Suspense>
        <SignIn />
      </Suspense>
    </main>
  );
}
