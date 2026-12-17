import {
  OAUTH_PROVIDERS,
  isOAuthProvider,
  oauthStartPath,
  type OAuthProvider,
} from '@blueprint/auth';

import { buttonVariants } from '@blueprint/ui/components/button';

const ERRORS: Record<string, string> = {
  oauth: '소셜 로그인을 완료하지 못했습니다. 다시 시도해 주세요.',
  suspended: '정지된 계정입니다. 관리자에게 문의하세요.',
  unavailable: '지금은 로그인할 수 없습니다. 잠시 후 다시 시도해 주세요.',
  account_exists:
    '이 이메일로 가입된 계정이 있어 연결할 수 없습니다. 그 계정으로 로그인하거나 다른 계정을 사용해 주세요.',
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
          이 이메일로 가입된 계정이 있습니다. 위에서 비밀번호로 로그인하면{' '}
          {linking} 계정이 연결되고, 이후 {linking}로도 로그인할 수 있습니다.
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
          {OAUTH_PROVIDERS[provider].label}로 계속하기
        </a>
      ))}
    </div>
  );
}
