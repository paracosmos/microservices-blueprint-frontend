import { SignIn } from '@blueprint/app/sign-in';
import { SignInPage } from '@blueprint/app/sign-in-page';
import { useTranslations } from 'next-intl';

export default function Page() {
  const t = useTranslations('signInPage');
  return (
    <SignInPage>
      <SignIn title={t('title')} description={t('description')} />
    </SignInPage>
  );
}
