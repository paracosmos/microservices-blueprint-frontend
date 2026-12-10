import { SignIn } from '@blueprint/app/sign-in';
import { SignInPage } from '@blueprint/app/sign-in-page';

export default function Page() {
  return (
    <SignInPage>
      <SignIn
        title="Admin sign in"
        description="Only accounts with the admin role can continue."
      />
    </SignInPage>
  );
}
