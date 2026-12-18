import type {
  BoardSchema,
  RequestBody,
  board,
  user,
} from '@blueprint/api-contract';

import type { SignUp } from './auth';
import type { Comment, LikedPosts, NewComment, NewPost, Post } from './board';

/** Compiles only when `A` is assignable to `B`. */
type Fits<A extends B, B> = A;

/**
 * Checked by `tsc` against the types generated from the backend's OpenAPI documents: what the
 * backend answers fits what these schemas parse, and what they let through fits what it accepts.
 */
export type ContractChecks = [
  Fits<BoardSchema<'PostResponse'>, Post>,
  Fits<BoardSchema<'CommentResponse'>, Comment>,
  Fits<BoardSchema<'LikedResponse'>, LikedPosts>,
  Fits<NewPost, RequestBody<board.paths['/api/v1/posts'], 'post'>>,
  Fits<
    NewComment,
    RequestBody<board.paths['/api/v1/posts/{id}/comments'], 'post'>
  >,
  Fits<SignUp, RequestBody<user.paths['/api/v1/users'], 'post'>>,
];
