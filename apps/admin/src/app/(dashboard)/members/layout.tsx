import { MemberSearchProvider } from '@/components/members/member-search';

export default function MembersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MemberSearchProvider>{children}</MemberSearchProvider>;
}
