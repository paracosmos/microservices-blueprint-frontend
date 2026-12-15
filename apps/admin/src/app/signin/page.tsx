import { SignIn } from '@blueprint/app/sign-in';
import { SignInPage } from '@blueprint/app/sign-in-page';

export default function Page() {
  return (
    <SignInPage>
      <SignIn
        title="관리자 로그인"
        description="관리자 권한이 있는 계정만 들어갈 수 있습니다."
      />
    </SignInPage>
  );
}
