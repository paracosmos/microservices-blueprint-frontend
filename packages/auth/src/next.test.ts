import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { isPublicPath } = await import('./next');

describe('isPublicPath', () => {
  const publicPaths = ['/', '/signin', '/api/auth/*'];

  it('matches exact paths and wildcard prefixes', () => {
    expect(isPublicPath('/', publicPaths)).toBe(true);
    expect(isPublicPath('/signin', publicPaths)).toBe(true);
    expect(isPublicPath('/api/auth/signin', publicPaths)).toBe(true);
  });

  it('does not treat "/" or a shared prefix as a wildcard', () => {
    expect(isPublicPath('/me', publicPaths)).toBe(false);
    expect(isPublicPath('/signin-help', publicPaths)).toBe(false);
    expect(isPublicPath('/api/authz', publicPaths)).toBe(false);
  });
});
