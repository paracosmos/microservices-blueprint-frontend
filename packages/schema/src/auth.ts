import { z } from 'zod';

import { localeSchema, nicknameSchema } from './user';

// Messages in these schemas are keys under `validation` in packages/i18n/messages.

/** Lower bound of the backends' password policy, in characters. */
export const PASSWORD_MIN_LENGTH = 15;
/** Upper bound of the backends' password policy; longer input can never match. */
export const PASSWORD_MAX_LENGTH = 128;

/** Body of POST /api/v1/auth/signin on both backends. */
export const signInSchema = z.object({
  email: z.email('email'),
  // The length policy applies at sign-up; sign-in only needs a value.
  password: z
    .string()
    .min(1, 'passwordRequired')
    .max(PASSWORD_MAX_LENGTH, 'passwordTooLong'),
});
export type SignIn = z.infer<typeof signInSchema>;

/** A password being set, under the length policy of both backends. */
export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, 'passwordLength')
  .max(PASSWORD_MAX_LENGTH, 'passwordLength');

/**
 * A code from a password reset mail, as typed: spaces, hyphens and case do not matter. Crockford
 * Base32; the length is a setting of the backends.
 */
export const resetCodeSchema = z
  .string()
  .transform((typed) => typed.replace(/[\s-]/g, '').toUpperCase())
  .pipe(z.string().regex(/^[0-9A-HJKMNP-TV-Z]{6,32}$/, 'resetCode'));

/** Body of POST /api/v1/users/password-reset/request on both backends. */
export const passwordResetRequestSchema = signInSchema.pick({ email: true });
export type PasswordResetRequest = z.infer<typeof passwordResetRequestSchema>;

/** Body of POST /api/v1/users/password-reset/confirm on both backends. */
export const passwordResetConfirmSchema = passwordResetRequestSchema.extend({
  code: resetCodeSchema,
  newPassword: newPasswordSchema,
});
export type PasswordResetConfirm = z.infer<typeof passwordResetConfirmSchema>;

/** Most terms ids the backends take in one sign-up. */
const AGREED_TERMS_MAX = 16;

/** Body of POST /api/v1/users on both backends. */
export const signUpSchema = z.object({
  email: z.email('email'),
  password: newPasswordSchema,
  nickname: nicknameSchema,
  /** Versions from GET /api/v1/terms; every required one must be listed. */
  agreedTermsIds: z.array(z.string().min(1)).max(AGREED_TERMS_MAX),
});
export type SignUp = z.infer<typeof signUpSchema>;

/** A sign-up with the language the form was shown in; an unknown one counts as none. */
export const signUpRequestSchema = signUpSchema.extend({
  locale: localeSchema.optional().catch(undefined),
});
export type SignUpRequest = z.infer<typeof signUpRequestSchema>;

/** Token response of the backends; lifetimes are in seconds. */
export const tokenResponseSchema = z.object({
  accessToken: z.string().min(1),
  tokenType: z.literal('Bearer'),
  expiresIn: z.number().int().positive(),
  refreshToken: z.string().min(1),
  refreshExpiresIn: z.number().int().positive(),
  /** The provider a link token linked at this sign-in. */
  linkedProvider: z.string().optional(),
});
export type TokenResponse = z.infer<typeof tokenResponseSchema>;

/** Verified access token claims; role is absent for members without one. */
export const sessionClaimsSchema = z.object({
  sub: z.string().min(1),
  iss: z.string(),
  aud: z.union([z.string(), z.array(z.string())]),
  exp: z.number(),
  iat: z.number(),
  jti: z.string().optional(),
  role: z.string().optional(),
});
export type SessionClaims = z.infer<typeof sessionClaimsSchema>;
