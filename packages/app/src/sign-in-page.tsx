import type * as React from 'react';
import { Suspense } from 'react';

/** Centers the sign-in card; Suspense is required by useSearchParams. */
export function SignInPage({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Suspense>{children}</Suspense>
    </main>
  );
}
