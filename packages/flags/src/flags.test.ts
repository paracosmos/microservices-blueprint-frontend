import { describe, expect, it } from 'vitest';

import { BOARD_SEARCH_BOX, flagEnabled, memberContext } from './flags';

describe('flags', () => {
  it('builds the context from the session', () => {
    expect(memberContext(null)).toEqual({});
    expect(memberContext({ sub: 'u1' })).toEqual({ targetingKey: 'u1' });
    expect(memberContext({ sub: 'u1', role: 'admin' })).toEqual({
      targetingKey: 'u1',
      role: 'admin',
    });
  });

  it('reads the search box flag from the bundled flags', async () => {
    const bundledValue = await flagEnabled(BOARD_SEARCH_BOX, true);
    expect(await flagEnabled(BOARD_SEARCH_BOX, false)).toBe(bundledValue);
  });
});
