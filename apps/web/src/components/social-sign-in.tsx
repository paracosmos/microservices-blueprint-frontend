import {
  OAUTH_PROVIDERS,
  isOAuthProvider,
  oauthStartPath,
  type OAuthProvider,
} from '@blueprint/auth';

import { buttonVariants } from '@blueprint/ui/components/button';

const ERRORS: Record<string, string> = {
  oauth: 'Social sign-in did not complete. Try again.',
  unavailable: 'Sign-in is unavailable right now. Try again later.',
  account_exists:
    'An account with this email already exists and cannot be linked. Sign in to it, or use another account.',
};

interface SocialSignInProps {
  providers: OAuthProvider[];
  /** Same-site path to return to after sign-in. */
  next: string;
  /** `error` from the callback's redirect back here. */
  error?: string;
  /** `link` from the callback: a provider waiting for this account's password sign-in. */
  link?: string;
}

/** Links that start a sign-in with each enabled provider; plain links, so they work before hydration. */
export function SocialSignIn({
  providers,
  next,
  error,
  link,
}: SocialSignInProps) {
  const message = error ? ERRORS[error] : undefined;
  const linking =
    link && isOAuthProvider(link) ? OAUTH_PROVIDERS[link].label : undefined;
  if (providers.length === 0 && !message && !linking) {
    return null;
  }
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      {linking ? (
        <p role="status" className="text-sm">
          You already have an account with this email. Sign in with its password
          above to connect {linking}; after that, {linking} signs you in too.
        </p>
      ) : null}
      {message ? (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      ) : null}
      {providers.map((provider) => (
        <a
          key={provider}
          href={oauthStartPath(provider, next)}
          className={buttonVariants({ variant: 'outline' })}
        >
          Continue with {OAUTH_PROVIDERS[provider].label}
        </a>
      ))}
    </div>
  );
}
