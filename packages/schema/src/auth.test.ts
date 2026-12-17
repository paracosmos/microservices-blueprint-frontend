import { describe, expect, it } from 'vitest';

import {
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  resetCodeSchema,
  signInSchema,
  signUpSchema,
  tokenResponseSchema,
} from './auth';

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

describe('signUpSchema', () => {
  const values = {
    email: 'lee@example.com',
    password: 'correct-horse-battery',
    nickname: ' lee ',
    agreedTermsIds: ['t-1'],
  };
  const accepts = (change: object) =>
    signUpSchema.safeParse({ ...values, ...change }).success;

  it('trims the nickname and keeps the rest', () => {
    expect(signUpSchema.parse(values)).toEqual({ ...values, nickname: 'lee' });
  });

  it.each([
    [14, false],
    [15, true],
    [128, true],
    [129, false],
  ])('takes a password of %i characters: %s', (length, expected) => {
    expect(accepts({ password: 'a'.repeat(length) })).toBe(expected);
    // The Rust backend counts characters, not UTF-16 units.
    expect(accepts({ password: '😀'.repeat(length) })).toBe(expected);
  });

  it.each([
    ['   ', false],
    ['가'.repeat(50), true],
    ['가'.repeat(51), false],
  ])('checks the nickname %j: %s', (nickname, expected) => {
    expect(accepts({ nickname })).toBe(expected);
  });

  it('refuses a malformed email and more terms ids than the backends take', () => {
    expect(accepts({ email: 'lee' })).toBe(false);
    expect(accepts({ agreedTermsIds: Array(16).fill('t') })).toBe(true);
    expect(accepts({ agreedTermsIds: Array(17).fill('t') })).toBe(false);
  });
});

describe('resetCodeSchema', () => {
  it.each([
    ['ab12-cd34 ', 'AB12CD34'],
    ['AB12 CD34', 'AB12CD34'],
    ['abcdef', 'ABCDEF'],
  ])('reads %j as %s', (typed, code) => {
    expect(resetCodeSchema.parse(typed)).toBe(code);
  });

  it.each(['', 'AB12C', 'ABCDEFGU', 'ABCDEFGI', 'A'.repeat(33)])(
    'refuses %j',
    (typed) => {
      expect(resetCodeSchema.safeParse(typed).success).toBe(false);
    },
  );
});

describe('password reset bodies', () => {
  const confirm = (newPassword: string) =>
    passwordResetConfirmSchema.safeParse({
      email: 'kim@example.com',
      code: 'AB12CD34',
      newPassword,
    }).success;

  it.each([
    [14, false],
    [15, true],
    [128, true],
    [129, false],
  ])('takes a new password of %i characters: %s', (length, expected) => {
    expect(confirm('p'.repeat(length))).toBe(expected);
  });

  it('refuses a malformed email', () => {
    expect(passwordResetRequestSchema.safeParse({ email: 'kim' }).success).toBe(
      false,
    );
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
