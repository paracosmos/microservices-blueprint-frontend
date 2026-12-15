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

  return (
    <>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        대시보드
      </h1>
      <div className="grid gap-4 md:grid-cols-3">
        <AccountCard
          title="로그인 정보"
          description="BFF를 거쳐 백엔드에서 불러온 정보입니다."
        />
        <Card>
          <CardHeader>
            <CardDescription>역할</CardDescription>
            <CardTitle data-testid="role">{session.role}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>회원 ID</CardDescription>
            <CardTitle>{session.sub}</CardTitle>
          </CardHeader>
        </Card>
      </div>
    </>
  );
}
