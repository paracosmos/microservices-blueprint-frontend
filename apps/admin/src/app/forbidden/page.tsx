import { SignOutButton } from '@blueprint/app/sign-out-button';

export default function ForbiddenPage() {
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
