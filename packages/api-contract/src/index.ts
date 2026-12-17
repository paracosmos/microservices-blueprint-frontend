import type * as board from './generated/board';
import type * as user from './generated/user';

export type { board, user };

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** A schema of the board API's document, by its name there. */
export type BoardSchema<K extends keyof board.components['schemas']> =
  board.components['schemas'][K];

/** A schema of the user API's document, by its name there. */
export type UserSchema<K extends keyof user.components['schemas']> =
  user.components['schemas'][K];

type Operation<P, M extends Method> = P extends Record<M, infer O> ? O : never;

/** The JSON request body of an operation of path item `P`, as the backend documents it. */
export type RequestBody<P, M extends Method> =
  Operation<P, M> extends {
    requestBody?: { content: { 'application/json': infer B } };
  }
    ? B
    : never;
