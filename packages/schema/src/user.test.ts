import { describe, expect, it } from 'vitest';

import { termsListSchema } from './user';

describe('termsListSchema', () => {
  const terms = {
    id: 't-1',
    kind: 'TOS',
    version: '2026-12',
    title: '이용약관',
    content: '본문',
    contentUrl: null,
    required: true,
    effectiveAt: '2026-12-01T00:00:00Z',
  };

  it('takes versions without a link, and no versions at all', () => {
    expect(termsListSchema.parse([terms])).toEqual([terms]);
    expect(termsListSchema.parse([])).toEqual([]);
  });

  it('refuses a version that does not say whether it is required', () => {
    const { required: _required, ...rest } = terms;
    expect(termsListSchema.safeParse([rest]).success).toBe(false);
  });
});
