'use client';

import type { AdminMember } from '@blueprint/schema';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Skeleton } from '@blueprint/ui/components/skeleton';

import { AuditTrail } from '@/components/audit/audit-trail';
import { PageHeader } from '@/components/page-header';
import { QueryError } from '@/components/query-error';
import { ReasonButton } from '@/components/reason-dialog';
import { StatusBadge } from '@/components/status-badge';
import { Time } from '@/components/time';
import {
  adminKeys,
  changeMember,
  fetchMember,
  ITEM_READS,
  type MemberAction,
} from '@/lib/admin-api';
import { NONE } from '@/lib/format';

/** The message key for what an action means for this member. */
const descriptionOf = (
  action: MemberAction,
  { suspendedAt, withdrawnAt }: AdminMember,
) => {
  switch (action) {
    case 'suspend':
      return 'suspend.description';
    case 'unsuspend':
      return withdrawnAt ? 'unsuspend.withdrawn' : 'unsuspend.description';
    case 'withdraw':
      return suspendedAt ? 'withdraw.suspended' : 'withdraw.active';
  }
};

/** What an administrator can do to a member; the backend decides for real. */
const actionsFor = ({ status, suspendedAt }: AdminMember): MemberAction[] => {
  if (status === 'active') {
    return ['suspend', 'withdraw'];
  }
  if (status === 'suspended') {
    return ['unsuspend', 'withdraw'];
  }
  return suspendedAt ? ['unsuspend'] : [];
};

interface MemberActionsProps {
  member: AdminMember;
  viewerId: string;
}

const MemberActions = ({ member, viewerId }: MemberActionsProps) => {
  const t = useTranslations('memberDetail');
  if (member.id === viewerId) {
    return <p className="text-sm text-muted-foreground">{t('own')}</p>;
  }
  if (member.role === 'admin' && member.status === 'active') {
    return <p className="text-sm text-muted-foreground">{t('isAdmin')}</p>;
  }
  return (
    <div className="flex gap-2">
      {actionsFor(member).map((action) => {
        return (
          <ReasonButton
            key={action}
            label={t(`${action}.label`)}
            title={t(`${action}.title`)}
            destructive={action !== 'unsuspend'}
            description={t(descriptionOf(action, member))}
            action={(reason) => changeMember(member.id, action, reason)}
          />
        );
      })}
    </div>
  );
};

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="flex flex-col gap-1">
    <dt className="text-xs text-muted-foreground">{name}</dt>
    <dd className="text-sm">{children}</dd>
  </div>
);

interface MemberDetailProps {
  id: string;
  /** The signed-in administrator. */
  viewerId: string;
}

export const MemberDetail = ({ id, viewerId }: MemberDetailProps) => {
  const t = useTranslations();
  const found = useQuery({
    queryKey: adminKeys.member(id),
    queryFn: () => fetchMember(id),
    ...ITEM_READS,
  });
  if (found.isPending) {
    return <Skeleton className="h-40 w-full" />;
  }
  if (found.isLoadingError) {
    return <QueryError query={found} />;
  }
  const member = found.data;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={member.nickname} />
      {found.isRefetchError && <QueryError query={found} />}
      <dl className="grid gap-4 sm:grid-cols-3">
        <Fact name={t('fields.status')}>
          <StatusBadge status={member.status} />
        </Fact>
        <Fact name={t('fields.role')}>
          {t(member.role === 'admin' ? 'roles.admin' : 'roles.member')}
        </Fact>
        <Fact name={t('memberDetail.id')}>{member.id}</Fact>
        <Fact name={t('fields.email')}>{member.email ?? NONE}</Fact>
        <Fact name={t('memberDetail.emailCheck')}>
          {t(
            member.emailVerified
              ? 'memberDetail.emailVerified'
              : 'memberDetail.emailUnverified',
          )}
        </Fact>
        <Fact name={t('fields.joined')}>
          <Time at={member.createdAt} />
        </Fact>
        <Fact name={t('memberDetail.suspendedAt')}>
          <Time at={member.suspendedAt} />
        </Fact>
        <Fact name={t('memberDetail.withdrawnAt')}>
          <Time at={member.withdrawnAt} />
        </Fact>
      </dl>
      <MemberActions member={member} viewerId={viewerId} />
      <AuditTrail targetId={member.id} />
    </div>
  );
};
