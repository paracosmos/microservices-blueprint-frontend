import { describe, expect, it } from 'vitest';

import { adminFileSchema, isReason, newTermsSchema, REASON_MAX } from './admin';

describe('isReason', () => {
  it.each([
    ['', false],
    ['  ', false],
    [' spam ', true],
    ['🐈'.repeat(REASON_MAX), true],
    ['x'.repeat(REASON_MAX + 1), false],
  ])('tells whether %j is one', (value, want) => {
    expect(isReason(value)).toBe(want);
  });
});

describe('newTermsSchema', () => {
  const terms = {
    kind: 'TOS',
    version: '2',
    title: 'Terms',
    content: 'Text',
    contentUrl: '',
    required: true,
    effectiveAt: '',
  };

  it('takes a version without a link that takes effect at once', () => {
    expect(newTermsSchema.safeParse(terms).success).toBe(true);
  });

  it.each([
    { contentUrl: 'javascript:alert(1)' },
    { contentUrl: 'http://example.com' },
    { contentUrl: 'example.com' },
    { effectiveAt: '2020-01-01T00:00' },
    { version: 'x'.repeat(21) },
    { content: ' ' },
  ])('refuses %j', (change) => {
    expect(newTermsSchema.safeParse({ ...terms, ...change }).success).toBe(
      false,
    );
  });
});

it('reads a file that kept only its id and status', () => {
  const file = { id: 'f1', status: 'active', ownerId: null, size: null };
  expect(adminFileSchema.parse(file)).toEqual(file);
});
