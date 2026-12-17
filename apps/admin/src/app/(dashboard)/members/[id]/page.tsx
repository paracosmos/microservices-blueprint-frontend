import { MemberDetail } from '@/components/members/member-detail';
import { verifyAdmin } from '@/lib/dal';

export default async function MemberPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const session = await verifyAdmin();
  const { id } = await params;
  return <MemberDetail id={id} viewerId={session.sub} />;
}
