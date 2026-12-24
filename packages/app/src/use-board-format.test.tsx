import { renderCommon } from '@blueprint/i18n/testing';
import type { Locale } from '@blueprint/i18n/locales';
import { expect, it } from 'vitest';

import { useBoardFormat } from './use-board-format';

const formatIn = (locale: Locale) => {
  let format!: ReturnType<typeof useBoardFormat>;
  const Probe = () => {
    format = useBoardFormat();
    return null;
  };
  renderCommon(<Probe />, { locale });
  return format;
};

it('shows dates in UTC', () => {
  const { date } = formatIn('ko');
  expect(date(Date.UTC(2026, 0, 2))).toMatch(/2026\. 1\. 2\..*12:00 UTC$/);
  expect(date(Date.UTC(2026, 0, 2) - 1)).toContain('2026. 1. 1.');
  expect(formatIn('en').date(Date.UTC(2026, 0, 2))).toMatch(
    /^Jan 2, 2026, 12:00.AM UTC$/,
  );
});

it('names an author without a nickname by the start of the id', () => {
  const { author } = formatIn('ko');
  expect(author('0123456789')).toBe('회원 01234567');
  expect(author('0123456789', null)).toBe('회원 01234567');
  expect(author('0123456789', 'kim')).toBe('kim');
  expect(formatIn('en').author('0123456789')).toBe('Member 01234567');
});

it('groups the digits of a count', () => {
  expect(formatIn('ko').count(1200)).toBe('1,200');
});
