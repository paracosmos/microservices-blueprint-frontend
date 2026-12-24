'use client';

import {
  IdFilter,
  ListFooter,
  PeriodFilter,
  SearchBox,
  SelectFilter,
} from '@blueprint/app/list-controls';
import type { ListQuery, ListRules } from '@blueprint/app/list-query';
import { usePagedList, type Page } from '@blueprint/app/use-paged-list';
import type { QueryKey } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { startTransition } from 'react';

import { Skeleton } from '@blueprint/ui/components/skeleton';

import { DataTable, type Column } from '@/components/data-table';
import { QueryError } from '@/components/query-error';
import type { TextKey } from '@/i18n/text-key';

const SORTS = [
  { value: 'createdAt,desc', label: 'posts.newest' },
  { value: 'createdAt,asc', label: 'posts.oldest' },
] as const;
const MAX_PAGE = 1000;

/** A filter of one list: a choice, or an id when it has no options. */
export interface AdminFilter {
  name: string;
  label: TextKey;
  options?: readonly { value: string; label: TextKey }[];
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

type Items = 'members' | 'posts' | 'comments' | 'files' | 'terms' | 'audit';

interface AdminListProps<T> {
  /** What the list holds, for its count and its name. */
  items: Items;
  rules: ListRules;
  filters: readonly AdminFilter[];
  columns: readonly Column<T>[];
  keyOf: (query: ListQuery) => QueryKey;
  fetchPage: (query: ListQuery) => Promise<Page<T>>;
  searchLabel?: TextKey;
  /** Keeps the search text here instead of in the address. */
  privateSearch?: { value: string; onSearch: (q: string) => void };
  dated?: boolean;
  sortable?: boolean;
}

/** A table of one admin list with its controls; the address holds the conditions. */
export const AdminList = <T extends { id: string }>({
  items,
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
  const t = useTranslations();
  const list = usePagedList({
    rules,
    keyOf,
    fetchPage,
    privateSearch: privateSearch?.value,
    // A row that moved away would take its open dialog along.
    refetchOnReturn: false,
  });
  const { query, setFilter } = list;
  // The router takes the address in a transition; the text has to arrive with it.
  const search = (q: string) =>
    startTransition(() => {
      privateSearch?.onSearch(q);
      setFilter(privateSearch ? {} : { q });
    });
  const setOne = (name: string, value: string) =>
    setFilter({ filters: { [name]: value } });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        {searchLabel && (
          <SearchBox label={t(searchLabel)} value={query.q} onSearch={search} />
        )}
        {filters.map(({ name, label, options }) =>
          options ? (
            <SelectFilter
              key={name}
              label={t(label)}
              value={query.filters[name] ?? ''}
              options={[
                { value: '', label: t('filterAll', { label: t(label) }) },
                ...options.map((option) => ({
                  value: option.value,
                  label: t(option.label),
                })),
              ]}
              onSelect={(value) => setOne(name, value)}
            />
          ) : (
            <IdFilter
              key={name}
              label={t(label)}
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
            label={t('list.sort')}
            value={query.sort}
            options={SORTS.map(({ value, label }) => ({
              value,
              label: t(label),
            }))}
            onSelect={(sort) => setFilter({ sort })}
          />
        )}
      </div>
      <Rows items={items} columns={columns} list={list} />
      <ListFooter
        countLabel={(count) => t(`lists.${items}.count`, { count })}
        list={list}
      />
    </div>
  );
};

interface RowsProps<T> {
  items: Items;
  columns: readonly Column<T>[];
  list: Pick<
    ReturnType<typeof usePagedList<T>>,
    'refusal' | 'loading' | 'rows'
  >;
}

const Rows = <T extends { id: string }>({
  items,
  columns,
  list: { refusal, loading, rows },
}: RowsProps<T>) => {
  const t = useTranslations();
  if (refusal) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {t(refusal)}
      </p>
    );
  }
  if (rows.isLoadingError) {
    return <QueryError query={rows} />;
  }
  if (loading || rows.isPending) {
    return <Skeleton className="h-24 w-full" />;
  }
  return (
    <>
      {rows.isRefetchError && <QueryError query={rows} />}
      <DataTable
        label={t(`lists.${items}.name`)}
        columns={columns}
        rows={rows.data.items}
        stale={rows.isPlaceholderData}
      />
    </>
  );
};
