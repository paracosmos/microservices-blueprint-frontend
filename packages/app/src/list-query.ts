/** What one list allows; each screen states its own. */
export interface ListRules {
  /** Sorts offered, as the API spells them. */
  sorts: readonly string[];
  defaultSort: string;
  searchable: boolean;
  /** Further filters by name: the values offered, or `id` for any member or resource id. */
  filters?: Readonly<Record<string, readonly string[] | 'id'>>;
  /** The deepest page the API serves for this search text. */
  maxPage: (q: string) => number;
}

/** State of a list screen, kept in the address. Empty text means "not set". */
export interface ListQuery {
  q: string;
  from: string;
  to: string;
  sort: string;
  page: number;
  /** The further filters that are set. An id is kept as typed; see `hasBadId`. */
  filters: Record<string, string>;
}

const SEARCH_MAX_CHARS = 100;
/** The API needs the day after the last one, so the last day of 9999 is out. */
export const LAST_DATE = '9999-12-30';

const searchText = (raw: string | null) =>
  [...(raw ?? '').trim()].slice(0, SEARCH_MAX_CHARS).join('');

/** A real calendar date, `YYYY-MM-DD`; anything else is dropped. */
const date = (raw: string | null) => {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw) || raw > LAST_DATE) {
    return '';
  }
  const parsed = new Date(`${raw}T00:00:00Z`);
  const real =
    !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(raw);
  return real ? raw : '';
};

const parseFilters = (
  params: Pick<URLSearchParams, 'get'>,
  { filters = {} }: ListRules,
) => {
  const set: Record<string, string> = {};
  for (const [name, allowed] of Object.entries(filters)) {
    const value = (params.get(name) ?? '').trim();
    if (value && (allowed === 'id' || allowed.includes(value))) {
      set[name] = value;
    }
  }
  return set;
};

/** Reads an address; a value the list does not allow falls back to the default. */
export const parseListQuery = (
  params: Pick<URLSearchParams, 'get'>,
  rules: ListRules,
): ListQuery => {
  const q = rules.searchable ? searchText(params.get('q')) : '';
  const sort = params.get('sort') ?? '';
  const page = params.get('page') ?? '';
  const validPage = /^\d{1,9}$/.test(page) && Number(page) <= rules.maxPage(q);
  return {
    q,
    from: date(params.get('from')),
    to: date(params.get('to')),
    sort: rules.sorts.includes(sort) ? sort : rules.defaultSort,
    page: validPage ? Number(page) : 0,
    filters: parseFilters(params, rules),
  };
};

/** The address of a query, without the defaults. */
export const toSearchParams = (
  query: ListQuery,
  rules: ListRules,
): URLSearchParams => {
  const params = new URLSearchParams();
  for (const key of ['q', 'from', 'to'] as const) {
    if (query[key]) {
      params.set(key, query[key]);
    }
  }
  for (const [name, value] of Object.entries(query.filters)) {
    if (value) {
      params.set(name, value);
    }
  }
  if (query.sort !== rules.defaultSort) {
    params.set('sort', query.sort);
  }
  if (query.page > 0) {
    params.set('page', String(query.page));
  }
  return params;
};

/** Whether two queries differ by their page only. */
export const isSameList = (a: ListQuery, b: ListQuery) =>
  JSON.stringify({ ...a, page: 0 }) === JSON.stringify({ ...b, page: 0 });

export const BAD_ID = 'id 형식이 아닙니다.';
/** The shape of every member or resource id. */
export const isId = (value: string) => /^[0-9A-Za-z-]{1,36}$/.test(value);

/** Whether an id filter holds no id: the list without it would be read as that id's. */
export const hasBadId = (query: ListQuery, rules: ListRules) =>
  Object.entries(query.filters).some(
    ([name, value]) => rules.filters?.[name] === 'id' && !isId(value),
  );

/** Both dates are set and the first comes after the last. */
export const isPeriodReversed = ({
  from,
  to,
}: Pick<ListQuery, 'from' | 'to'>) => from !== '' && to !== '' && from > to;

/** Whether anything narrows the list. */
export const isFiltered = ({ q, from, to, filters }: ListQuery) =>
  q !== '' || from !== '' || to !== '' || Object.keys(filters).length > 0;
