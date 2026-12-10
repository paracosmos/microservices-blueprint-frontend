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

  it('leaves the length policy to sign-up', () => {
    const result = signInSchema.safeParse({
      email: 'kim@example.com',
      password: 'short',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a malformed email and an empty password', () => {
    const result = signInSchema.safeParse({ email: 'kim', password: '' });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual([
      'email',
      'password',
    ]);
  });
});

describe('tokenResponseSchema', () => {
  it('requires the refresh token both backends issue', () => {
    const accessOnly = {
      accessToken: 'a.b.c',
      tokenType: 'Bearer',
      expiresIn: 900,
    };
    expect(tokenResponseSchema.safeParse(accessOnly).success).toBe(false);
    expect(
      tokenResponseSchema.parse({
        ...accessOnly,
        refreshToken: 'r',
        refreshExpiresIn: 1_209_600,
      }).refreshExpiresIn,
    ).toBe(1_209_600);
  });
});
