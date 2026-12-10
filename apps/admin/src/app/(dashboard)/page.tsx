import { getSession } from '@blueprint/auth/next';

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@blueprint/ui/components/card';

import { AccountCard } from '@/components/account-card';

export default async function DashboardPage() {
  const session = await getSession();

  return (
    <>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        Dashboard
      </h1>
      <div className="grid gap-4 md:grid-cols-3">
        <AccountCard />
        <Card>
          <CardHeader>
            <CardDescription>Role</CardDescription>
            <CardTitle data-testid="role">{session?.role}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Member id</CardDescription>
            <CardTitle>{session?.sub}</CardTitle>
          </CardHeader>
        </Card>
      </div>
    </>
  );
}
