import { needsAdminTotp } from '@blueprint/auth/next';

import { SignOutButton } from '@blueprint/app/sign-out-button';

/** Where members set up two-step sign-in; unset leaves the instruction as text. */
const totpSetupUrl = process.env.MEMBER_TOTP_SETUP_URL;

export default async function ForbiddenPage() {
  if (await needsAdminTotp()) {
    return (
      <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="font-heading text-2xl font-semibold">
          2단계 인증이 필요합니다
        </h1>
        <p className="max-w-sm text-muted-foreground">
          관리자 계정은 인증 앱(OTP)을 등록해야 관리자 권한으로 로그인할 수
          있습니다. 회원 사이트의 내 정보에서 2단계 인증을 켠 뒤, 로그아웃하고
          다시 로그인해 주세요. 그때부터 로그인할 때 인증 앱 코드를 묻습니다.
        </p>
        {totpSetupUrl ? (
          <a
            href={totpSetupUrl}
            className="text-sm underline underline-offset-3"
            rel="noreferrer"
          >
            2단계 인증 설정하러 가기
          </a>
        ) : null}
        <SignOutButton />
      </main>
    );
  }
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="font-heading text-2xl font-semibold">관리자 권한 없음</h1>
      <p className="max-w-sm text-muted-foreground">
        로그인은 되었지만 이 계정에는 관리자 권한이 없습니다.
      </p>
      <SignOutButton />
    </main>
  );
}
