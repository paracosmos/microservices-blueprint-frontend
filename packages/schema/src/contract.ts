import type {
  BoardSchema,
  RequestBody,
  UserSchema,
  board,
  user,
} from '@blueprint/api-contract';

import type { NewTermsTranslation } from './admin';
import type { SignUpRequest } from './auth';
import type {
  Comment,
  LikedPosts,
  NewComment,
  NewPost,
  NewReport,
  Post,
} from './board';
import type { Avatar, Notification, ReadNotifications } from './user';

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
  Fits<
    NewReport,
    RequestBody<board.paths['/api/v1/posts/{id}/reports'], 'post'>
  >,
  Fits<UserSchema<'AvatarResponse'>, Avatar>,
  Fits<UserSchema<'NotificationResponse'>, Notification>,
  Fits<
    ReadNotifications,
    RequestBody<user.paths['/api/v1/users/me/notifications/read'], 'post'>
  >,
  Fits<SignUpRequest, RequestBody<user.paths['/api/v1/users'], 'post'>>,
  Fits<
    NewTermsTranslation,
    RequestBody<user.paths['/api/v1/admin/terms/{id}/translations'], 'post'>
  >,
];
