import type { Locale } from '@blueprint/i18n/locales';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { vi } from 'vitest';

import { render } from './intl';

const BASE = '/api/backend/api/v1/admin';

type Answer = (call: {
  url: URL;
  body: unknown;
}) => Response | Promise<Response>;

/** Answers calls of the admin API by method and path; anything else fails the test. */
export const stubBackend = (answers: Record<string, Answer>) => {
  const calls: { route: string; search: string; body: unknown }[] = [];
  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    const url = new URL(path, 'http://app.test');
    const route = `${init?.method ?? 'GET'} ${url.pathname.replace(BASE, '')}`;
    const body: unknown =
      typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ route, search: url.search, body });
    const answer = answers[route];
    if (!answer) {
      throw new Error(`unexpected call: ${route}`);
    }
    return answer({ url, body });
  });
  return {
    calls,
    of: (route: string) => calls.filter((call) => call.route === route),
  };
};

export const pageOf = (items: unknown[], totalElements = items.length) =>
  Response.json({ items, page: 0, size: 20, totalElements });

export const done = () => new Response(null, { status: 204 });

export const refused = (status: number, detail?: string) =>
  Response.json({ status, detail }, { status });

export const renderScreen = (screen: ReactNode, locale?: Locale) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      {screen}
    </QueryClientProvider>,
    { locale },
  );
