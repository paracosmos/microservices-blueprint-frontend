const VERIFICATION = '/api/backend/api/v1/users/me/email-verification';
const TOKEN_KEY = 'email-verification-token';
const TOKEN_PARAM = 'token';
/** The backend's wait between two mails; a longer one means the day's limit. */
const MAIL_COOLDOWN_SECS = 60;

export class VerificationError extends Error {
  constructor(
    readonly status: number,
    readonly retryAfterSecs = 0,
  ) {
    super(`email verification returned ${status}`);
    this.name = 'VerificationError';
  }
}

const post = async (path: string, init: RequestInit = {}): Promise<void> => {
  const response = await fetch(path, { method: 'POST', ...init });
  if (!response.ok) {
    throw new VerificationError(
      response.status,
      Number(response.headers.get('retry-after')) || 0,
    );
  }
};

/** Mails a new link to the signed-in member. */
export const sendVerificationMail = () => post(VERIFICATION);

/** Verifies the signed-in member's email with the token of a mailed link. */
export const confirmEmail = (token: string) =>
  post(`${VERIFICATION}/confirm`, {
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token }),
  });

const tokenInAddress = () =>
  new URLSearchParams(window.location.hash.slice(1)).get(TOKEN_PARAM);

/** The token of the link this tab opened last. */
export const currentToken = (): string | null =>
  tokenInAddress() ?? sessionStorage.getItem(TOKEN_KEY);

/**
 * Moves the token from the address to the tab's storage, now and for each later link:
 * it stays out of the history and survives a sign-in on the way.
 */
export function watchToken(onChange: () => void): () => void {
  const move = () => {
    const token = tokenInAddress();
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token);
      const { pathname, search } = window.location;
      // With no state, the Next router takes over the new address and keeps its own state.
      window.history.replaceState(null, '', `${pathname}${search}`);
    }
    onChange();
  };
  move();
  // A second link opened in this tab changes only the fragment.
  window.addEventListener('hashchange', move);
  return () => window.removeEventListener('hashchange', move);
}

/** Forgets this token, not one that a later link has put in its place. */
export const dropToken = (token: string) => {
  if (sessionStorage.getItem(TOKEN_KEY) === token) {
    sessionStorage.removeItem(TOKEN_KEY);
  }
};

export const statusOf = (error: unknown): number =>
  error instanceof VerificationError ? error.status : 0;

/** The message key for a verification mail that was not sent. */
export const sendErrorKey = (error: unknown) => {
  if (!(error instanceof VerificationError) || error.status !== 429) {
    return 'unverifiedEmail.errors.unavailable';
  }
  return error.retryAfterSecs > MAIL_COOLDOWN_SECS
    ? 'unverifiedEmail.errors.dailyLimit'
    : 'unverifiedEmail.errors.tooSoon';
};
