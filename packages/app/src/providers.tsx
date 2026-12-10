'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import type * as React from 'react';

import { ThemeProvider } from '@blueprint/ui/components/theme-provider';
import { TooltipProvider } from '@blueprint/ui/components/tooltip';

import { getQueryClient } from './query-client';

interface ProvidersProps {
  children: React.ReactNode;
  /** CSP nonce for the theme script that runs before hydration. */
  nonce?: string;
}

export function Providers({ children, nonce }: ProvidersProps) {
  const queryClient = getQueryClient();
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider nonce={nonce}>
        <TooltipProvider>{children}</TooltipProvider>
      </ThemeProvider>
      <ReactQueryDevtools />
    </QueryClientProvider>
  );
}
