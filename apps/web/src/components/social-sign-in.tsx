import {
  OAUTH_PROVIDERS,
  oauthStartPath,
  type OAuthProvider,
} from '@blueprint/auth';

import { buttonVariants } from '@blueprint/ui/components/button';

const ERRORS: Record<string, string> = {
  oauth: 'Social sign-in did not complete. Try again.',
  unavailable: 'Sign-in is unavailable right now. Try again later.',
  account_exists:
    'An account with this email already exists. Sign in the way you first signed up.',
};

interface SocialSignInProps {
  providers: OAuthProvider[];
  /** Same-site path to return to after sign-in. */
  next: string;
  /** `error` from the callback's redirect back here. */
  error?: string;
}

/** Links that start a sign-in with each enabled provider; plain links, so they work before hydration. */
export function SocialSignIn({ providers, next, error }: SocialSignInProps) {
  const message = error ? ERRORS[error] : undefined;
  if (providers.length === 0 && !message) {
    return null;
  }
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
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
