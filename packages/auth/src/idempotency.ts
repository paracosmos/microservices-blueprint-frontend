/** The request header a retry carries so the backend runs the request once (docs/idempotency.md in the backend). */
export const IDEMPOTENCY_KEY_HEADER = 'idempotency-key';

/** The header for `key`, as a Structured Fields string. */
export const idempotencyHeader = (key: string) => ({
  [IDEMPOTENCY_KEY_HEADER]: `"${key}"`,
});

export interface SubmissionKey {
  /** The key for submitting `body`: the same while the body is the same, a new one once it changes. */
  keyFor(body: unknown): string;
  /** Forgets the key, after a submission succeeded. */
  reset(): void;
}

/**
 * One key per submission of a form: a retry of the same values (a second click, a resend after
 * a timeout) reuses it, so the backend creates nothing twice; changed values get a new key.
 */
export function createSubmissionKey(
  newKey: () => string = () => crypto.randomUUID(),
): SubmissionKey {
  let last: { body: string; key: string } | undefined;
  return {
    keyFor(body) {
      const text = JSON.stringify(body);
      if (last?.body !== text) {
        last = { body: text, key: newKey() };
      }
      return last.key;
    },
    reset() {
      last = undefined;
    },
  };
}
