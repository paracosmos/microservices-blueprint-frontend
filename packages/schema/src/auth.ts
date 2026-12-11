import { z } from 'zod';

/** Upper bound of the backends' password policy; longer input can never match. */
export const PASSWORD_MAX_LENGTH = 128;

/** Body of POST /api/v1/auth/signin on both backends. */
export const signInSchema = z.object({
  email: z.email('Enter a valid email address.'),
  // The length policy applies at sign-up; sign-in only needs a value.
  password: z
    .string()
    .min(1, 'Enter your password.')
    .max(PASSWORD_MAX_LENGTH, 'Password is too long.'),
});
export type SignIn = z.infer<typeof signInSchema>;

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
