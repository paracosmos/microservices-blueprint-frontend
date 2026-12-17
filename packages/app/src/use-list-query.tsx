'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import {
  parseListQuery,
  toSearchParams,
  type ListQuery,
  type ListRules,
} from './list-query';

/**
 * State of a list screen kept in the address, so a reload, the back button and
 * a shared link show the same list. Render the caller inside `<Suspense>`, as
 * `useSearchParams` requires.
 */
export const useListQuery = (rules: ListRules) => {
  const router = useRouter();
  const pathname = usePathname();
  const query = parseListQuery(useSearchParams(), rules);

  const href = (next: ListQuery) => {
    const params = toSearchParams(next, rules).toString();
    return params ? `${pathname}?${params}` : pathname;
  };

  return {
    query,
    /** Changes the conditions and goes back to the first page. */
    setFilter: (change: Partial<Omit<ListQuery, 'page'>>) =>
      router.push(href({ ...query, ...change, page: 0 })),
    setPage: (page: number) => router.push(href({ ...query, page })),
    /** Corrects the page without adding to the history. */
    replacePage: (page: number) => router.replace(href({ ...query, page })),
  };
};
