'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { useState } from 'react';
import type * as React from 'react';

import { ThemeProvider } from '@blueprint/ui/components/theme-provider';
import { TooltipProvider } from '@blueprint/ui/components/tooltip';

import { getQueryClient } from './query-client';

interface ProvidersProps {
  children: React.ReactNode;
  /** CSP nonce for the theme script that runs before hydration. */
  nonce?: string;
}

export const Providers = ({ children, nonce }: Readonly<ProvidersProps>) => {
  const queryClient = getQueryClient();
  // The page's CSP holds the nonce of the document request; refreshed layouts bring new ones.
  const [documentNonce] = useState(nonce);
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider nonce={documentNonce}>
        <TooltipProvider>{children}</TooltipProvider>
      </ThemeProvider>
      <ReactQueryDevtools />
    </QueryClientProvider>
  );
};
