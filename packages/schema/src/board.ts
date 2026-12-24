import { z } from 'zod';

/** Limits the backends enforce on board input, counted in characters after trimming. */
export const POST_TITLE_MAX = 200;
export const POST_CONTENT_MAX = 20_000;
export const COMMENT_MAX = 2_000;

/** One page of a list endpoint. */
export const pageSchema = <T extends z.ZodType>(item: T) =>
  z.object({
    items: z.array(item),
    page: z.number().int().nonnegative(),
    size: z.number().int().nonnegative(),
    totalElements: z.number().int().nonnegative(),
  });

/**
 * The author's current nickname, from the board's copy of member profiles. Null when the
 * author withdrew or the copy has not caught up yet; absent from older backends.
 */
const authorNickname = z.string().nullish();

/** The address of the author's photo; null as for the nickname, or without a photo. */
const authorAvatarUrl = z.string().nullish();

/** A post; createdAt is milliseconds since the epoch. */
export const postSchema = z.object({
  id: z.string(),
  authorId: z.string(),
  authorNickname,
  authorAvatarUrl,
  title: z.string(),
  content: z.string(),
  createdAt: z.number(),
  /** Absent from older backends. */
  likeCount: z.number().int().nonnegative().default(0),
});
export type Post = z.infer<typeof postSchema>;
export const postPageSchema = pageSchema(postSchema);
export type PostPage = z.infer<typeof postPageSchema>;

/** Answer of GET /api/v1/me/likes: the asked posts the member liked. */
export const likedPostsSchema = z.object({ postIds: z.array(z.string()) });
export type LikedPosts = z.infer<typeof likedPostsSchema>;

export const commentSchema = z.object({
  id: z.string(),
  authorId: z.string(),
  authorNickname,
  authorAvatarUrl,
  body: z.string(),
  createdAt: z.number(),
});
export type Comment = z.infer<typeof commentSchema>;
export const commentPageSchema = pageSchema(commentSchema);
export type CommentPage = z.infer<typeof commentPageSchema>;

const text = (max: number, name: 'postTitle' | 'postContent' | 'comment') =>
  z.string().trim().min(1, `${name}Required`).max(max, `${name}TooLong`);

/** Body of POST /api/v1/posts. */
export const newPostSchema = z.object({
  title: text(POST_TITLE_MAX, 'postTitle'),
  content: text(POST_CONTENT_MAX, 'postContent'),
});
export type NewPost = z.infer<typeof newPostSchema>;

/** Why a member reports a post, in the order the choices are shown. */
export const REPORT_REASONS = [
  'spam',
  'abuse',
  'sexual',
  'privacy',
  'illegal',
  'other',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** Body of POST /api/v1/posts/{id}/reports. */
export interface NewReport {
  reason: ReportReason;
}

/** Body of POST /api/v1/posts/{id}/comments. */
export const newCommentSchema = z.object({
  body: text(COMMENT_MAX, 'comment'),
});
export type NewComment = z.infer<typeof newCommentSchema>;
