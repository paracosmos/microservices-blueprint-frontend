'use client';

import type { AdminMember } from '@blueprint/schema';
import Link from 'next/link';

import { AdminList, rulesOf } from '@/components/admin-list';
import type { Column } from '@/components/data-table';
import { StatusBadge, statusOptions } from '@/components/status-badge';
import { Text } from '@/components/text';
import { Time } from '@/components/time';
import { adminKeys, searchMembers } from '@/lib/admin-api';
import { NONE } from '@/lib/format';
import { MEMBERS_PATH } from '@/lib/routes';

import { useMemberSearch } from './member-search';

const FILTERS = [
  {
    name: 'status',
    label: 'fields.status',
    options: statusOptions('active', 'suspended', 'withdrawn'),
  },
  {
    name: 'role',
    label: 'fields.role',
    options: [{ value: 'admin', label: 'roles.admin' }],
  },
] as const;
const RULES = rulesOf(FILTERS);

const COLUMNS: Column<AdminMember>[] = [
  {
    header: 'fields.nickname',
    cell: ({ id, nickname }) => (
      <Link
        href={`${MEMBERS_PATH}/${encodeURIComponent(id)}`}
        className="font-medium hover:underline"
      >
        {nickname}
      </Link>
    ),
  },
  { header: 'fields.email', cell: ({ email }) => email ?? NONE },
  {
    header: 'fields.status',
    cell: ({ status }) => <StatusBadge status={status} />,
  },
  {
    header: 'fields.role',
    cell: ({ role }) => (
      <Text name={role === 'admin' ? 'roles.admin' : 'roles.member'} />
    ),
  },
  { header: 'fields.joined', cell: ({ createdAt }) => <Time at={createdAt} /> },
];

export const MemberList = () => (
  <AdminList
    items="members"
    rules={RULES}
    filters={FILTERS}
    columns={COLUMNS}
    keyOf={adminKeys.members}
    fetchPage={searchMembers}
    searchLabel="searches.members"
    privateSearch={useMemberSearch()}
  />
);
