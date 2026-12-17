import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  createSubmissionKey,
  idempotencyHeader,
  randomKey,
} from './idempotency';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('createSubmissionKey', () => {
  const counter = () => {
    let n = 0;
    return () => `k${++n}`;
  };

  it('reuses the key while the values stay the same', () => {
    const keys = createSubmissionKey(counter());
    expect(keys.keyFor({ title: 'a' })).toBe('k1');
    expect(keys.keyFor({ title: 'a' })).toBe('k1');
  });

  it('takes a new key once the values change or after a success', () => {
    const keys = createSubmissionKey(counter());
    expect(keys.keyFor({ title: 'a' })).toBe('k1');
    expect(keys.keyFor({ title: 'b' })).toBe('k2');
    keys.reset();
    expect(keys.keyFor({ title: 'b' })).toBe('k3');
  });

  it('makes random UUIDs by default', () => {
    expect(createSubmissionKey().keyFor({})).toMatch(UUID_V4);
  });
});

describe('idempotencyHeader', () => {
  it('quotes the key as a Structured Fields string', () => {
    expect(idempotencyHeader('k1')).toEqual({ 'idempotency-key': '"k1"' });
  });

  it('escapes quotes and backslashes', () => {
    expect(idempotencyHeader(String.raw`a"b\c`)).toEqual({
      'idempotency-key': String.raw`"a\"b\\c"`,
    });
  });
});

describe('randomKey', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('makes a UUID v4 outside a secure context too', () => {
    const { getRandomValues } = crypto;
    vi.stubGlobal('crypto', {
      getRandomValues: getRandomValues.bind(crypto),
    });
    expect(randomKey()).toMatch(UUID_V4);
  });
});
