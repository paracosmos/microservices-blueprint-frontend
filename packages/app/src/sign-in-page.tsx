import type * as React from 'react';
import { Suspense } from 'react';

import { LocaleSelect } from './locale-select';

/** Centers the sign-in card; Suspense is required by useSearchParams. */
export function SignInPage({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col gap-4 p-4 sm:p-6">
      <div className="self-end">
        <LocaleSelect />
      </div>
      <div className="flex flex-1 items-center justify-center">
        <Suspense>{children}</Suspense>
      </div>
    </main>
  );
}
