import { z } from 'zod';

/** Languages the backends write mail and terms in. */
export const localeSchema = z.enum(['ko', 'en']);

/** A member's photo; an uploaded one is the member's own to delete, others belong to a sign-in provider. */
export const avatarSchema = z.object({
  url: z.url(),
  source: z.string(),
});
export type Avatar = z.infer<typeof avatarSchema>;

/** GET /api/v1/users/me. */
export const userSchema = z.object({
  id: z.string(),
  email: z.string().nullable().optional(),
  nickname: z.string(),
  /** Language of mail and push; absent from a backend without it. */
  locale: localeSchema.optional(),
  /** Null without a photo; absent from a backend that keeps none. */
  avatar: avatarSchema.nullish(),
});
export type User = z.infer<typeof userSchema>;

/** An entry of GET /api/v1/users/me/notifications. */
export const notificationSchema = z.object({
  id: z.string(),
  kind: z.string(),
  /** Its fields depend on the kind. */
  payload: z.unknown(),
  createdAt: z.string(),
  /** Null while unread. */
  readAt: z.string().nullish(),
});
export type Notification = z.infer<typeof notificationSchema>;

export const notificationListSchema = z.array(notificationSchema);

/** The most notifications the backend lists, and marks as read, at once. */
export const NOTIFICATIONS_MAX = 50;

/** Payload of the kind COMMENT_ON_POST. */
export const commentOnPostSchema = z.object({ postId: z.string().min(1) });

/** POST /api/v1/users/me/notifications/read. */
export interface ReadNotifications {
  ids: string[];
}

export const NICKNAME_MAX_LENGTH = 50;

/** A nickname being set; the backends also refuse control and invisible characters. */
export const nicknameSchema = z
  .string()
  .trim()
  .min(1, 'nicknameRequired')
  .max(NICKNAME_MAX_LENGTH, 'nicknameTooLong');

/** A published version of the terms; its text never changes. */
export const termsSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['TOS', 'PRIVACY', 'MARKETING']),
  version: z.string(),
  /** Language of the title and the text; absent from a backend without translations. */
  locale: localeSchema.optional(),
  title: z.string(),
  content: z.string(),
  contentUrl: z.string().nullish(),
  required: z.boolean(),
  effectiveAt: z.string(),
});
export type Terms = z.infer<typeof termsSchema>;

/** GET /api/v1/terms: the versions in effect; empty until an operator publishes one. */
export const termsListSchema = z.array(termsSchema);
