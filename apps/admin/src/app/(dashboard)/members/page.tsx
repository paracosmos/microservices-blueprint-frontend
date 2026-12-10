import { verifyAdmin } from '@/lib/dal';

export default async function MembersPage() {
  await verifyAdmin();
  return (
    <>
      <h1 className="font-heading text-2xl font-semibold tracking-tight">
        Members
      </h1>
      <p className="text-muted-foreground">
        Member management arrives with the backend admin API.
      </p>
    </>
  );
}
