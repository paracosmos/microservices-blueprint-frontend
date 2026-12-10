import { z } from 'zod';

/** Body of POST /api/v1/auth/signin on both backends. */
export const signInSchema = z.object({
  email: z.email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});
export type SignIn = z.infer<typeof signInSchema>;

/** Token response of the backends; refreshToken is present only when the backend issues one. */
export const tokenResponseSchema = z.object({
  accessToken: z.string().min(1),
  tokenType: z.literal('Bearer'),
  expiresIn: z.number().int().positive(),
  refreshToken: z.string().min(1).optional(),
  refreshExpiresIn: z.number().int().positive().optional(),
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
