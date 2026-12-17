'use client';

import type { AdminMember } from '@blueprint/schema';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { retryList } from '@blueprint/app/api-error';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import { AuditTrail } from '@/components/audit/audit-trail';
import { PageHeader } from '@/components/page-header';
import { ReasonButton } from '@/components/reason-dialog';
import { StatusBadge } from '@/components/status-badge';
import {
  adminKeys,
  changeMember,
  fetchMember,
  type MemberAction,
} from '@/lib/admin-api';
import { readErrorMessage } from '@/lib/admin-errors';
import { formatTime, NONE } from '@/lib/format';

const WITHDRAW_ACTIVE =
  '탈퇴한 회원은 30일 안에 스스로 복구할 수 있고, 그 뒤에는 같은 이메일로 다시 가입할 수 있습니다. 계속 막으려면 탈퇴시키지 말고 정지하세요.';
const WITHDRAW_SUSPENDED =
  '정지된 회원은 탈퇴 뒤 스스로 복구할 수 없습니다. 30일 뒤에는 같은 이메일로 다시 가입할 수 있으니, 계속 막으려면 탈퇴시키지 말고 정지로 두세요.';

const ACTIONS: Record<
  MemberAction,
  {
    label: string;
    title: string;
    destructive: boolean;
    description: (member: AdminMember) => string;
  }
> = {
  suspend: {
    label: '정지',
    title: '이 회원을 정지할까요?',
    destructive: true,
    description: () =>
      '모든 기기에서 로그아웃되고, 해제할 때까지 로그인하거나 글을 쓸 수 없습니다.',
  },
  unsuspend: {
    label: '정지 해제',
    title: '정지를 해제할까요?',
    destructive: false,
    description: ({ withdrawnAt }) =>
      withdrawnAt
        ? '이 회원은 탈퇴한 상태입니다. 해제하면 탈퇴 뒤 30일 안에는 스스로 복구할 수 있습니다.'
        : '다시 로그인하고 글을 쓸 수 있습니다.',
  },
  withdraw: {
    label: '탈퇴',
    title: '이 회원을 탈퇴시킬까요?',
    destructive: true,
    description: ({ suspendedAt }) =>
      suspendedAt ? WITHDRAW_SUSPENDED : WITHDRAW_ACTIVE,
  },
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
  if (member.id === viewerId) {
    return (
      <p className="text-sm text-muted-foreground">
        자기 계정은 여기서 바꿀 수 없습니다.
      </p>
    );
  }
  if (member.role === 'admin' && member.status === 'active') {
    return (
      <p className="text-sm text-muted-foreground">
        관리자는 여기서 정지하거나 탈퇴시킬 수 없습니다. 운영자가 관리자 권한을
        먼저 해제해야 합니다.
      </p>
    );
  }
  return (
    <div className="flex gap-2">
      {actionsFor(member).map((action) => {
        const { label, title, destructive, description } = ACTIONS[action];
        return (
          <ReasonButton
            key={action}
            label={label}
            title={title}
            destructive={destructive}
            description={description(member)}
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
  const found = useQuery({
    queryKey: adminKeys.member(id),
    queryFn: () => fetchMember(id),
    retry: retryList,
  });
  if (found.isPending) {
    return <Skeleton className="h-40 w-full" />;
  }
  if (found.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {readErrorMessage(found.error)}
      </p>
    );
  }
  const member = found.data;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={member.nickname} />
      <dl className="grid gap-4 sm:grid-cols-3">
        <Fact name="상태">
          <StatusBadge status={member.status} />
        </Fact>
        <Fact name="역할">{member.role === 'admin' ? '관리자' : '회원'}</Fact>
        <Fact name="회원 ID">{member.id}</Fact>
        <Fact name="이메일">{member.email ?? NONE}</Fact>
        <Fact name="이메일 확인">
          {member.emailVerified ? '확인함' : '확인하지 않음'}
        </Fact>
        <Fact name="가입일">{formatTime(member.createdAt)}</Fact>
        <Fact name="정지한 시각">{formatTime(member.suspendedAt)}</Fact>
        <Fact name="탈퇴한 시각">{formatTime(member.withdrawnAt)}</Fact>
      </dl>
      <MemberActions member={member} viewerId={viewerId} />
      <AuditTrail targetId={member.id} />
    </div>
  );
};
