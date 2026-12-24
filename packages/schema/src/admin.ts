import { z } from 'zod';

import { pageSchema, postSchema } from './board';
import { localeSchema, termsSchema } from './user';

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

export const adminTermsSchema = termsSchema.extend({
  createdAt: z.string(),
  /** Languages it is translated into; absent from a backend without translations. */
  translations: z.array(z.string()).optional(),
});
export type AdminTerms = z.infer<typeof adminTermsSchema>;
export const adminTermsPageSchema = pageSchema(adminTermsSchema);

/** Posts, comments and files of the board; times are milliseconds since the epoch. */
const hiddenOrDeleted = {
  hiddenAt: z.number().nullish(),
  deletedAt: z.number().nullish(),
};
export const adminPostSchema = postSchema.extend({
  ...hiddenOrDeleted,
  /** Reports no admin has settled yet; absent from older backends. */
  openReports: z.number().int().nonnegative().default(0),
  /** How many of them give each reason; a newer backend may know more reasons. */
  reportReasons: z
    .array(z.object({ reason: z.string(), count: z.number().int().positive() }))
    .default([]),
});
export type AdminPost = z.infer<typeof adminPostSchema>;
export const adminPostSummarySchema = adminPostSchema.omit({
  content: true,
  reportReasons: true,
});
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

/** Limits the backends enforce on a terms version, in characters. */
export const TERMS_VERSION_MAX = 20;
export const TERMS_TITLE_MAX = 200;
export const TERMS_CONTENT_MAX = 50_000;
export const TERMS_URL_MAX = 500;

const limited = (
  max: number,
  name: 'termsVersion' | 'termsTitle' | 'termsContent',
) =>
  z
    .string()
    .trim()
    .min(1, `${name}Required`)
    .refine((value) => characters(value) <= max, `${name}TooLong`);

const isHttps = (value: string) =>
  URL.canParse(value) && new URL(value).protocol === 'https:';

/** The form of a new terms version. `effectiveAt` is a local date and time, empty for "now". */
export const newTermsSchema = z.object({
  kind: termsSchema.shape.kind,
  version: limited(TERMS_VERSION_MAX, 'termsVersion'),
  title: limited(TERMS_TITLE_MAX, 'termsTitle'),
  content: limited(TERMS_CONTENT_MAX, 'termsContent'),
  contentUrl: z
    .string()
    .trim()
    .max(TERMS_URL_MAX, 'termsUrlTooLong')
    .refine((value) => value === '' || isHttps(value), 'httpsUrl'),
  required: z.boolean(),
  effectiveAt: z
    .string()
    .refine(
      (value) => value === '' || Date.parse(value) > Date.now(),
      'futureTime',
    ),
});
export type NewTerms = z.infer<typeof newTermsSchema>;

/** The form of a translation of a published version. */
export const newTermsTranslationSchema = newTermsSchema
  .pick({ title: true, content: true })
  .extend({ locale: localeSchema });
export type NewTermsTranslation = z.infer<typeof newTermsTranslationSchema>;
