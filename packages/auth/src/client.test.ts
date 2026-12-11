import { describe, expect, it } from 'vitest';

import { safeNextPath } from './client';

describe('safeNextPath', () => {
  it('keeps same-site paths', () => {
    expect(safeNextPath('/me?tab=1')).toBe('/me?tab=1');
  });

  it('falls back for external or protocol-relative targets', () => {
    expect(safeNextPath('https://evil.test')).toBe('/');
    expect(safeNextPath('//evil.test')).toBe('/');
    expect(safeNextPath('/\\evil.test')).toBe('/');
    expect(safeNextPath('/\t/evil.test')).toBe('/');
    expect(safeNextPath('/\n/evil.test')).toBe('/');
    expect(safeNextPath('/a\\b')).toBe('/');
    expect(safeNextPath(null, '/home')).toBe('/home');
  });
});
