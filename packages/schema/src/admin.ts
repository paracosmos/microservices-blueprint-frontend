import { z } from 'zod';

import { pageSchema, postSchema } from './board';
import { termsSchema } from './user';

/** Characters a reason or a terms text may have, as the backends count them: by code point. */
const characters = (value: string) => [...value].length;
export const REASON_MAX = 500;
export const isReason = (value: string) => {
  const length = characters(value.trim());
  return length >= 1 && length <= REASON_MAX;
};

/** A member as administrators see it; times are RFC 3339. */
export const adminMemberSchema = z.object({
  id: z.string(),
  email: z.string().nullish(),
  nickname: z.string(),
  role: z.string().nullish(),
  status: z.enum(['active', 'suspended', 'withdrawn']),
  emailVerified: z.boolean(),
  createdAt: z.string(),
  suspendedAt: z.string().nullish(),
  withdrawnAt: z.string().nullish(),
});
export type AdminMember = z.infer<typeof adminMemberSchema>;
export const adminMemberPageSchema = pageSchema(adminMemberSchema);

export const adminTermsSchema = termsSchema.extend({ createdAt: z.string() });
export type AdminTerms = z.infer<typeof adminTermsSchema>;
export const adminTermsPageSchema = pageSchema(adminTermsSchema);

/** Posts, comments and files of the board; times are milliseconds since the epoch. */
const hiddenOrDeleted = {
  hiddenAt: z.number().nullish(),
  deletedAt: z.number().nullish(),
};
export const adminPostSchema = postSchema.extend(hiddenOrDeleted);
export type AdminPost = z.infer<typeof adminPostSchema>;
export const adminPostSummarySchema = adminPostSchema.omit({ content: true });
export type AdminPostSummary = z.infer<typeof adminPostSummarySchema>;
export const adminPostPageSchema = pageSchema(adminPostSummarySchema);

export const adminCommentSchema = z.object({
  id: z.string(),
  postId: z.string(),
  authorId: z.string(),
  authorNickname: z.string().nullish(),
  body: z.string(),
  createdAt: z.number(),
  deletedAt: z.number().nullish(),
});
export type AdminComment = z.infer<typeof adminCommentSchema>;
export const adminCommentPageSchema = pageSchema(adminCommentSchema);

/** A file uploaded long ago may lack everything but its id and status. */
export const adminFileSchema = z.object({
  id: z.string(),
  ownerId: z.string().nullish(),
  fileName: z.string().nullish(),
  mimeType: z.string().nullish(),
  size: z.number().nullish(),
  status: z.enum(['pending', 'active', 'deleted']),
  url: z.string().nullish(),
  createdAt: z.number().nullish(),
  deletedAt: z.number().nullish(),
});
export type AdminFile = z.infer<typeof adminFileSchema>;
export const adminFilePageSchema = pageSchema(adminFileSchema);

export const auditEntrySchema = z.object({
  id: z.string(),
  actorId: z.string(),
  action: z.string(),
  targetType: z.string(),
  targetId: z.string(),
  detail: z.record(z.string(), z.unknown()),
  createdAt: z.string(),
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;
export const auditPageSchema = pageSchema(auditEntrySchema);

const limited = (max: number, label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label}을(를) 입력해 주세요.`)
    .refine(
      (value) => characters(value) <= max,
      `${label}은(는) ${max.toLocaleString('ko-KR')}자 이하로 입력해 주세요.`,
    );

const isHttps = (value: string) =>
  URL.canParse(value) && new URL(value).protocol === 'https:';

/** The form of a new terms version. `effectiveAt` is a local date and time, empty for "now". */
export const newTermsSchema = z.object({
  kind: termsSchema.shape.kind,
  version: limited(20, '버전'),
  title: limited(200, '제목'),
  content: limited(50_000, '내용'),
  contentUrl: z
    .string()
    .trim()
    .max(500, '링크는 500자 이하로 입력해 주세요.')
    .refine(
      (value) => value === '' || isHttps(value),
      'https로 시작하는 주소를 입력해 주세요.',
    ),
  required: z.boolean(),
  effectiveAt: z
    .string()
    .refine(
      (value) => value === '' || Date.parse(value) > Date.now(),
      '지금보다 뒤의 시각을 입력하거나, 바로 시행하려면 비워 두세요.',
    ),
});
export type NewTerms = z.infer<typeof newTermsSchema>;
