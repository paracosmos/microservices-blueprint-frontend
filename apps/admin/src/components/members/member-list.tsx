'use client';

import type { AdminMember } from '@blueprint/schema';
import Link from 'next/link';

import { AdminList, rulesOf } from '@/components/admin-list';
import type { Column } from '@/components/data-table';
import { StatusBadge, statusOptions } from '@/components/status-badge';
import { adminKeys, searchMembers } from '@/lib/admin-api';
import { formatTime, NONE } from '@/lib/format';
import { MEMBERS_PATH } from '@/lib/routes';

import { useMemberSearch } from './member-search';

const FILTERS = [
  {
    name: 'status',
    label: '상태',
    options: statusOptions('active', 'suspended', 'withdrawn'),
  },
  {
    name: 'role',
    label: '역할',
    options: [{ value: 'admin', label: '관리자' }],
  },
];
const RULES = rulesOf(FILTERS);

const COLUMNS: Column<AdminMember>[] = [
  {
    header: '닉네임',
    cell: ({ id, nickname }) => (
      <Link
        href={`${MEMBERS_PATH}/${encodeURIComponent(id)}`}
        className="font-medium hover:underline"
      >
        {nickname}
      </Link>
    ),
  },
  { header: '이메일', cell: ({ email }) => email ?? NONE },
  { header: '상태', cell: ({ status }) => <StatusBadge status={status} /> },
  {
    header: '역할',
    cell: ({ role }) => (role === 'admin' ? '관리자' : '회원'),
  },
  { header: '가입일', cell: ({ createdAt }) => formatTime(createdAt) },
];

export const MemberList = () => (
  <AdminList
    noun="회원"
    rules={RULES}
    filters={FILTERS}
    columns={COLUMNS}
    keyOf={adminKeys.members}
    fetchPage={searchMembers}
    searchLabel="이메일·닉네임 검색"
    privateSearch={useMemberSearch()}
  />
);
