import { z } from 'zod';

/** GET /api/v1/users/me. */
export const userSchema = z.object({
  id: z.string(),
  email: z.string().nullable().optional(),
  nickname: z.string(),
});
export type User = z.infer<typeof userSchema>;

export const NICKNAME_MAX_LENGTH = 50;

/** A nickname being set; the backends also refuse control and invisible characters. */
export const nicknameSchema = z
  .string()
  .trim()
  .min(1, '닉네임을 입력해 주세요.')
  .max(
    NICKNAME_MAX_LENGTH,
    `닉네임은 ${NICKNAME_MAX_LENGTH}자 이하로 입력해 주세요.`,
  );

/** A published version of the terms; its text never changes. */
export const termsSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['TOS', 'PRIVACY', 'MARKETING']),
  version: z.string(),
  title: z.string(),
  content: z.string(),
  contentUrl: z.string().nullish(),
  required: z.boolean(),
  effectiveAt: z.string(),
});
export type Terms = z.infer<typeof termsSchema>;

/** GET /api/v1/terms: the versions in effect; empty until an operator publishes one. */
export const termsListSchema = z.array(termsSchema);
