/** The request header a retry carries so the backend runs the request once (docs/idempotency.md in the backend). */
export const IDEMPOTENCY_KEY_HEADER = 'idempotency-key';

/** The header for `key`, as a Structured Fields string. */
export const idempotencyHeader = (key: string) => ({
  [IDEMPOTENCY_KEY_HEADER]: `"${key.replaceAll(/["\\]/g, String.raw`\$&`)}"`,
});

const HEX = 16;

/** A random UUID v4; `crypto.randomUUID` exists only in a secure context (https, localhost). */
export const randomKey = (): string => {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = crypto.getRandomValues(new Uint8Array(HEX));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(HEX).padStart(2, '0')).join(
    '',
  );
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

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
  newKey: () => string = randomKey,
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
