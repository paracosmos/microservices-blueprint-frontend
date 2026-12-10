import { describe, expect, it } from 'vitest';

import { signInSchema, tokenResponseSchema } from './auth';

describe('signInSchema', () => {
  it('accepts a valid email and password', () => {
    const result = signInSchema.safeParse({
      email: 'kim@example.com',
      password: 'password123',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a malformed email and a short password', () => {
    const result = signInSchema.safeParse({ email: 'kim', password: 'short' });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual([
      'email',
      'password',
    ]);
  });
});

describe('tokenResponseSchema', () => {
  it('parses the backend sign-in response without a refresh token', () => {
    const tokens = tokenResponseSchema.parse({
      accessToken: 'a.b.c',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    expect(tokens.refreshToken).toBeUndefined();
  });
});
