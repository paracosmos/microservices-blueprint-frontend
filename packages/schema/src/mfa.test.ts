import { describe, expect, it } from 'vitest';

import { cleanCodeInput, isOneTimeCode } from './mfa';

describe('isOneTimeCode', () => {
  it('accepts six digits and grouped or bare recovery codes', () => {
    expect(isOneTimeCode('123456')).toBe(true);
    expect(isOneTimeCode(' 123456 ')).toBe(true);
    expect(isOneTimeCode('0000-1111-2222-3333-4444-5555')).toBe(true);
    expect(isOneTimeCode('abcd efgh jkmn pqrs tvwx yz01')).toBe(true);
    expect(isOneTimeCode('OIL0-1111-2222-3333-4444-5555')).toBe(true);
  });

  it('refuses anything else', () => {
    expect(isOneTimeCode('12345')).toBe(false);
    expect(isOneTimeCode('1234567')).toBe(false);
    expect(isOneTimeCode('0000-1111-2222-3333-4444-555')).toBe(false);
    expect(isOneTimeCode('UUUU-1111-2222-3333-4444-5555')).toBe(false);
    expect(isOneTimeCode('')).toBe(false);
  });
});

describe('cleanCodeInput', () => {
  it('drops other characters and upper-cases letters', () => {
    expect(cleanCodeInput('ab#c-1 2')).toBe('ABC-1 2');
    expect(cleanCodeInput('1'.repeat(60))).toHaveLength(40);
  });
});
