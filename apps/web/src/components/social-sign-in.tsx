import {
  isOAuthProvider,
  oauthStartPath,
  type OAuthProvider,
} from '@blueprint/auth';
import { useTranslations } from 'next-intl';

import { buttonVariants } from '@blueprint/ui/components/button';

const ERRORS = {
  oauth: 'errors.oauth',
  suspended: 'errors.suspended',
  unavailable: 'errors.unavailable',
  account_exists: 'errors.accountExists',
} as const;

const isKnownError = (error: string): error is keyof typeof ERRORS =>
  Object.hasOwn(ERRORS, error);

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
  const t = useTranslations('socialSignIn');
  const message = error && isKnownError(error) ? t(ERRORS[error]) : undefined;
  const linking = link && isOAuthProvider(link) ? link : undefined;
  if (providers.length === 0 && !message && !linking) {
    return null;
  }
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      {linking ? (
        <p role="status" className="text-sm">
          {t(`linking.${linking}`)}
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
          {t(`continueWith.${provider}`)}
        </a>
      ))}
    </div>
  );
}
