import { z } from 'zod';

/** GET /api/v1/users/me. */
export const userSchema = z.object({
  id: z.string(),
  email: z.string().nullable().optional(),
  nickname: z.string(),
});
export type User = z.infer<typeof userSchema>;
