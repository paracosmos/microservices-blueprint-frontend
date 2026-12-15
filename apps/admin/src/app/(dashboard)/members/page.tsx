import { verifyAdmin } from '@/lib/dal';

export default async function MembersPage() {
  await verifyAdmin();
  return (
    <>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        회원
      </h1>
      <p className="text-muted-foreground">
        회원 관리는 백엔드 관리자 API와 함께 제공될 예정입니다.
      </p>
    </>
  );
}
