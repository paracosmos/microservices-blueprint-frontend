import { getTranslations } from 'next-intl/server';

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@blueprint/ui/components/card';

import { AccountCard } from '@blueprint/app/account-card';

import { verifyAdmin } from '@/lib/dal';

export default async function DashboardPage() {
  const session = await verifyAdmin();
  const t = await getTranslations();

  return (
    <>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        {t('pages.dashboard')}
      </h1>
      <div className="grid gap-4 md:grid-cols-3">
        <AccountCard
          title={t('dashboard.account')}
          description={t('dashboard.accountDescription')}
        />
        <Card>
          <CardHeader>
            <CardDescription>{t('dashboard.role')}</CardDescription>
            <CardTitle data-testid="role">{session.role}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>{t('dashboard.memberId')}</CardDescription>
            <CardTitle>{session.sub}</CardTitle>
          </CardHeader>
        </Card>
      </div>
    </>
  );
}
