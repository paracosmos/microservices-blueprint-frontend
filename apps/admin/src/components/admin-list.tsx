'use client';

import {
  IdFilter,
  ListError,
  ListFooter,
  PeriodFilter,
  SearchBox,
  SelectFilter,
} from '@blueprint/app/list-controls';
import type { ListQuery, ListRules } from '@blueprint/app/list-query';
import { usePagedList, type Page } from '@blueprint/app/use-paged-list';
import type { QueryKey } from '@tanstack/react-query';

import { Button } from '@blueprint/ui/components/button';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import { DataTable, type Column } from '@/components/data-table';
import { readErrorMessage } from '@/lib/admin-errors';

const SORTS = [
  { value: 'createdAt,desc', label: '최신순' },
  { value: 'createdAt,asc', label: '오래된순' },
] as const;
const MAX_PAGE = 1000;

/** A filter of one list: a choice, or an id when it has no options. */
export interface AdminFilter {
  name: string;
  label: string;
  options?: readonly { value: string; label: string }[];
}

export const rulesOf = (
  filters: readonly AdminFilter[],
  searchable = false,
): ListRules => ({
  sorts: SORTS.map((sort) => sort.value),
  defaultSort: SORTS[0].value,
  searchable,
  maxPage: () => MAX_PAGE,
  filters: Object.fromEntries(
    filters.map(({ name, options }) => [
      name,
      options ? options.map((option) => option.value) : 'id',
    ]),
  ),
});

interface AdminListProps<T> {
  /** What the list holds, for its count and its name. */
  noun: string;
  rules: ListRules;
  filters: readonly AdminFilter[];
  columns: readonly Column<T>[];
  keyOf: (query: ListQuery) => QueryKey;
  fetchPage: (query: ListQuery) => Promise<Page<T>>;
  searchLabel?: string;
  /** Keeps the search text here instead of in the address. */
  privateSearch?: { value: string; onSearch: (q: string) => void };
  dated?: boolean;
  sortable?: boolean;
}

/** A table of one admin list with its controls; the address holds the conditions. */
export const AdminList = <T extends { id: string }>({
  noun,
  rules,
  filters,
  columns,
  keyOf,
  fetchPage,
  searchLabel,
  privateSearch,
  dated = true,
  sortable = true,
}: AdminListProps<T>) => {
  const list = usePagedList({
    rules,
    keyOf,
    fetchPage,
    privateSearch: privateSearch?.value,
  });
  const { query, setFilter } = list;
  const search = (q: string) => {
    privateSearch?.onSearch(q);
    setFilter(privateSearch ? {} : { q });
  };
  const setOne = (name: string, value: string) =>
    setFilter({ filters: { [name]: value } });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        {searchLabel && (
          <SearchBox label={searchLabel} value={query.q} onSearch={search} />
        )}
        {filters.map(({ name, label, options }) =>
          options ? (
            <SelectFilter
              key={name}
              label={label}
              value={query.filters[name] ?? ''}
              options={[{ value: '', label: `${label}: 전체` }, ...options]}
              onSelect={(value) => setOne(name, value)}
            />
          ) : (
            <IdFilter
              key={name}
              label={label}
              value={query.filters[name] ?? ''}
              onApply={(id) => setOne(name, id)}
            />
          ),
        )}
        {dated && (
          <PeriodFilter from={query.from} to={query.to} onApply={setFilter} />
        )}
        {sortable && (
          <SelectFilter
            label="정렬"
            value={query.sort}
            options={SORTS}
            onSelect={(sort) => setFilter({ sort })}
          />
        )}
      </div>
      <Rows noun={noun} columns={columns} list={list} />
      <ListFooter noun={noun} list={list} />
    </div>
  );
};

interface RowsProps<T> {
  noun: string;
  columns: readonly Column<T>[];
  list: Pick<
    ReturnType<typeof usePagedList<T>>,
    'refusal' | 'loading' | 'rows'
  >;
}

const Rows = <T extends { id: string }>({
  noun,
  columns,
  list: { refusal, loading, rows },
}: RowsProps<T>) => {
  if (refusal) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {refusal}
      </p>
    );
  }
  if (rows.isError) {
    return (
      <ListError
        message={readErrorMessage(rows.error)}
        action={
          <Button variant="outline" size="sm" onClick={() => rows.refetch()}>
            다시 시도
          </Button>
        }
      />
    );
  }
  if (loading || rows.isPending) {
    return <Skeleton className="h-24 w-full" />;
  }
  return (
    <DataTable
      label={`${noun} 목록`}
      columns={columns}
      rows={rows.data.items}
      stale={rows.isPlaceholderData}
    />
  );
};
