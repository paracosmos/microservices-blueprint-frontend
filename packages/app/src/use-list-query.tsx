'use client';

import { useSearchParams } from 'next/navigation';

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
  const query = parseListQuery(useSearchParams(), rules);

  // The history API changes the address at once and asks the server nothing.
  // Starting from the live address keeps a change made just before this one.
  const go = (
    change: Partial<ListQuery>,
    method: 'pushState' | 'replaceState',
  ) => {
    const { pathname, search } = window.location;
    const current = parseListQuery(new URLSearchParams(search), rules);
    const filters = { ...current.filters, ...change.filters };
    const next = { ...current, ...change, filters };
    const params = toSearchParams(next, rules).toString();
    if (params !== toSearchParams(current, rules).toString()) {
      window.history[method](
        null,
        '',
        params ? `${pathname}?${params}` : pathname,
      );
    }
  };

  return {
    query,
    /** Changes the conditions given, keeps the others and goes to the first page. */
    setFilter: (change: Partial<Omit<ListQuery, 'page'>>) =>
      go({ ...change, page: 0 }, 'pushState'),
    setPage: (page: number) => go({ page }, 'pushState'),
    /** Corrects the page without adding to the history. */
    replacePage: (page: number) => go({ page }, 'replaceState'),
  };
};
