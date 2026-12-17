import { describe, expect, it } from 'vitest';

import {
  hasBadId,
  isFiltered,
  isPeriodReversed,
  isSameList,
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
      filters: {},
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
      filters: {},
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

  describe('further filters', () => {
    const filtered: ListRules = {
      ...rules,
      filters: { status: ['active', 'suspended'], targetId: 'id' },
    };
    const read = (address: string) =>
      parseListQuery(new URLSearchParams(address), filtered);

    it('survive a round trip and make another list', () => {
      const query = read('status=active&targetId=u-1&page=2');
      expect(query.filters).toEqual({ status: 'active', targetId: 'u-1' });
      expect(toSearchParams(query, filtered).toString()).toBe(
        'status=active&targetId=u-1&page=2',
      );
      expect(isFiltered(query)).toBe(true);
      expect(isSameList(query, { ...query, page: 0 })).toBe(true);
      expect(isSameList(query, read('status=suspended&targetId=u-1'))).toBe(
        false,
      );
    });

    it('drop a value that is not offered and a name the list has not', () => {
      expect(read('status=gone&role=admin').filters).toEqual({});
    });

    it.each([
      ['0190b5a4-6e1c-7c3a-9a55-0f7c2f0f1f11', false],
      ['01J2Z3NDEKTSV4RRFFQ69G5FAV', false],
      ['kim@example.com', true],
      ['0190b5a4-6e1c-7c3a-9a55-0f7c2f0f1f11-', true],
    ])('keep the id %s and tell whether it is bad: %s', (id, bad) => {
      const query = read(`targetId=${encodeURIComponent(id)}`);
      expect(query.filters.targetId).toBe(id);
      expect(hasBadId(query, filtered)).toBe(bad);
    });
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
