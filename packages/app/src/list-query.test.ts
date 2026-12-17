import { describe, expect, it } from 'vitest';

import {
  isFiltered,
  isPeriodReversed,
  parseListQuery,
  toSearchParams,
  type ListRules,
} from './list-query';

const rules: ListRules = {
  sorts: ['createdAt,desc', 'createdAt,asc'],
  defaultSort: 'createdAt,desc',
  searchable: true,
  maxPage: (q) => (q ? 49 : 1000),
};
const parse = (address: string, searchable = true) =>
  parseListQuery(new URLSearchParams(address), { ...rules, searchable });

describe('list query', () => {
  it('starts with the defaults and leaves them out of the address', () => {
    const query = parse('');
    expect(query).toEqual({
      q: '',
      from: '',
      to: '',
      sort: 'createdAt,desc',
      page: 0,
    });
    expect(toSearchParams(query, rules).toString()).toBe('');
    expect(isFiltered(query)).toBe(false);
  });

  it('survives a round trip through the address', () => {
    const query = {
      q: '고양이 & 개',
      from: '2026-01-01',
      to: '2026-01-31',
      sort: 'createdAt,asc',
      page: 3,
    };
    expect(parse(toSearchParams(query, rules).toString())).toEqual(query);
    expect(isFiltered(query)).toBe(true);
  });

  it.each([
    ['page=1000', 1000],
    ['page=1001', 0],
    ['q=a&page=49', 49],
    ['q=a&page=50', 0],
    ['q=%20&page=60', 60],
    ['page=-1', 0],
    ['page=1.5', 0],
    ['page=1e2', 0],
    ['page=x', 0],
  ])('reads %s as page %i', (address, page) => {
    expect(parse(address).page).toBe(page);
  });

  it('ignores the search text, and its page limit, where search is off', () => {
    expect(parse('q=a&page=60', false)).toMatchObject({ q: '', page: 60 });
  });

  it.each(['2026-02-30', '2026-13-01', '2026-1-1', '9999-12-31', 'today'])(
    'drops %s, which is no date the API takes',
    (value) => {
      expect(parse(`from=${value}&to=${value}`)).toMatchObject({
        from: '',
        to: '',
      });
    },
  );

  it('drops a sort the list does not offer and cuts long text by characters', () => {
    expect(parse('sort=title,asc').sort).toBe('createdAt,desc');
    const cats = '🐈'.repeat(101);
    expect(parse(`q=${encodeURIComponent(cats)}`).q).toBe('🐈'.repeat(100));
  });

  it('knows a reversed period', () => {
    expect(isPeriodReversed({ from: '2026-01-02', to: '2026-01-01' })).toBe(
      true,
    );
    expect(isPeriodReversed({ from: '2026-01-01', to: '2026-01-01' })).toBe(
      false,
    );
    expect(isPeriodReversed({ from: '2026-01-02', to: '' })).toBe(false);
  });
});
