import { z } from 'zod';

const FORBIDDEN = 403;
const NOT_FOUND = 404;
const TOO_MANY_REQUESTS = 429;
const SERVER_ERROR = 500;
const UNAVAILABLE = 503;
const MAX_RETRIES = 3;

const problemSchema = z.object({ detail: z.string() });

/** A refused or failed call, with the reason the backend gave (RFC 9457 `detail`). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    what: string,
    readonly detail?: string,
  ) {
    super(`${what} returned ${status}`);
    this.name = 'ApiError';
  }
}

/** Sends a request and throws an ApiError unless it succeeded. */
export const request = async (
  what: string,
  url: string,
  init?: RequestInit,
): Promise<Response> => {
  const response = await fetch(url, init);
  if (!response.ok) {
    const problem = problemSchema.safeParse(
      await response.json().catch(() => null),
    );
    throw new ApiError(response.status, what, problem.data?.detail);
  }
  return response;
};

/** Like `request`, for an answer with a body. */
export const call = async <T extends z.ZodType>(
  what: string,
  url: string,
  schema: T,
  init?: RequestInit,
): Promise<z.infer<T>> =>
  schema.parse(await (await request(what, url, init)).json());

/** A POST with a JSON body. */
export const json = (
  body: unknown,
  headers: Record<string, string> = {},
): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json', ...headers },
  body: JSON.stringify(body),
});

const hasStatus = (error: unknown, status: number) =>
  error instanceof ApiError && error.status === status;

/** Whether the backend has no such resource. */
export const isNotFound = (error: unknown) => hasStatus(error, NOT_FOUND);

/** Whether the backend refused this member. */
export const isForbidden = (error: unknown) => hasStatus(error, FORBIDDEN);

/** Whether the edge's rate limit refused the call. */
export const isRateLimited = (error: unknown) =>
  hasStatus(error, TOO_MANY_REQUESTS);

/** Whether the backend does not offer this now, as search without its engine. */
export const isUnavailable = (error: unknown) => hasStatus(error, UNAVAILABLE);

/** Retries what may pass on its own; a refusal or a limit would only repeat. */
export const retryList = (failures: number, error: Error) =>
  failures < MAX_RETRIES &&
  !isUnavailable(error) &&
  !(error instanceof ApiError && error.status < SERVER_ERROR);
