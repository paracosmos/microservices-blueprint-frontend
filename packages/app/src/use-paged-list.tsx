'use client';

import { useQuery, type QueryKey } from '@tanstack/react-query';
import { useEffect } from 'react';

import { retryList } from './api-error';
import { PAGE_SIZE } from './board-api';
import {
  hasBadId,
  isPeriodReversed,
  isSameList,
  type ListQuery,
  type ListRules,
} from './list-query';
import { useListQuery } from './use-list-query';

/** A page as the list endpoints answer it. */
export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
}

interface PagedListOptions<T> {
  rules: ListRules;
  /** The query key of one page; the query must be its last element. */
  keyOf: (query: ListQuery) => QueryKey;
  fetchPage: (query: ListQuery) => Promise<Page<T>>;
  /** Search text kept out of the address. */
  privateSearch?: string;
  /** Whether coming back to the window reads the rows again. */
  refetchOnReturn?: boolean;
}

/** The message key for conditions that no request can answer. */
const refusalOf = (query: ListQuery, rules: ListRules) => {
  if (isPeriodReversed(query)) {
    return 'list.refusals.reversedPeriod' as const;
  }
  return hasBadId(query, rules) ? ('list.refusals.badId' as const) : null;
};

/** One page of a list whose conditions live in the address. */
export const usePagedList = <T,>({
  rules,
  keyOf,
  fetchPage,
  privateSearch,
  refetchOnReturn = true,
}: PagedListOptions<T>) => {
  const address = useListQuery(rules);
  const { replacePage } = address;
  const query =
    privateSearch === undefined
      ? address.query
      : { ...address.query, q: privateSearch };
  const refusal = refusalOf(query, rules);
  const rows = useQuery({
    queryKey: keyOf(query),
    queryFn: () => fetchPage(query),
    enabled: refusal === null,
    // Rows stay while paging; under other conditions they would be wrong.
    placeholderData: (shown, last) => {
      const before = last?.queryKey.at(-1) as ListQuery | undefined;
      return before && isSameList(before, query) ? shown : undefined;
    },
    retry: retryList,
    refetchOnWindowFocus: refetchOnReturn,
    refetchOnReconnect: refetchOnReturn,
  });

  const total = rows.data?.totalElements ?? 0;
  const lastPage = Math.min(
    Math.max(0, Math.ceil(total / PAGE_SIZE) - 1),
    rules.maxPage(query.q),
  );
  // Rows removed elsewhere can leave this page empty; a placeholder may be old.
  const pastEnd =
    rows.isSuccess && !rows.isPlaceholderData && query.page > lastPage;
  useEffect(() => {
    if (pastEnd) {
      replacePage(lastPage);
    }
  }, [pastEnd, lastPage, replacePage]);

  return {
    query,
    setFilter: address.setFilter,
    setPage: address.setPage,
    rows,
    /** The message key for why nothing is asked for, if so. */
    refusal,
    loading: rows.isPending || pastEnd,
    /** How many there are; null until the page shown is certain. */
    total: refusal === null && rows.isSuccess && !pastEnd ? total : null,
    page: query.page,
    lastPage,
  };
};
