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

/** A post; createdAt is milliseconds since the epoch. */
export const postSchema = z.object({
  id: z.string(),
  authorId: z.string(),
  authorNickname,
  title: z.string(),
  content: z.string(),
  createdAt: z.number(),
});
export type Post = z.infer<typeof postSchema>;
export const postPageSchema = pageSchema(postSchema);
export type PostPage = z.infer<typeof postPageSchema>;

export const commentSchema = z.object({
  id: z.string(),
  authorId: z.string(),
  authorNickname,
  body: z.string(),
  createdAt: z.number(),
});
export type Comment = z.infer<typeof commentSchema>;
export const commentPageSchema = pageSchema(commentSchema);
export type CommentPage = z.infer<typeof commentPageSchema>;

const text = (max: number, label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter the ${label}.`)
    .max(
      max,
      `Keep the ${label} under ${max.toLocaleString('en')} characters.`,
    );

/** Body of POST /api/v1/posts. */
export const newPostSchema = z.object({
  title: text(POST_TITLE_MAX, 'title'),
  content: text(POST_CONTENT_MAX, 'content'),
});
export type NewPost = z.infer<typeof newPostSchema>;

/** Body of POST /api/v1/posts/{id}/comments. */
export const newCommentSchema = z.object({
  body: text(COMMENT_MAX, 'comment'),
});
export type NewComment = z.infer<typeof newCommentSchema>;
