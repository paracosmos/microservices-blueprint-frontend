import { getSession } from '@blueprint/auth/next';

import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@blueprint/ui/components/card';

import { AccountCard } from '@blueprint/app/account-card';

export default async function DashboardPage() {
  const session = await getSession();

  return (
    <>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        Dashboard
      </h1>
      <div className="grid gap-4 md:grid-cols-3">
        <AccountCard
          title="Signed in"
          description="Loaded from the backend through the BFF."
        />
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
