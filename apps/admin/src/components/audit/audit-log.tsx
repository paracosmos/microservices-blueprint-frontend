'use client';

import { useListQuery } from '@blueprint/app/use-list-query';
import type { ListQuery } from '@blueprint/app/list-query';

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@blueprint/ui/components/tabs';

import { AdminList, rulesOf, type AdminFilter } from '@/components/admin-list';
import { adminKeys, fetchAudit, type AuditLogName } from '@/lib/admin-api';

import {
  AUDIT_COLUMNS,
  CONTENT_ACTIONS,
  MEMBER_ACTIONS,
} from './audit-columns';

const filtersFor = (options: AdminFilter['options']): AdminFilter[] => [
  { name: 'action', label: '동작', options },
  { name: 'actorId', label: '관리자 id' },
  { name: 'targetId', label: '대상 id' },
];

const LOGS = [
  {
    value: 'members',
    label: '회원·약관',
    filters: filtersFor(MEMBER_ACTIONS),
  },
  { value: 'content', label: '콘텐츠', filters: filtersFor(CONTENT_ACTIONS) },
] as const;

/** Every filter of both logs and the open tab, so that moving keeps the rest. */
const TAB_RULES = rulesOf([
  ...filtersFor([...MEMBER_ACTIONS, ...CONTENT_ACTIONS]),
  { name: 'tab', label: '기록', options: LOGS },
]);

const isLog = (value: unknown): value is AuditLogName =>
  LOGS.some((log) => log.value === value);

/** The logs of the two services, each in its own tab: they are stored and paged apart. */
export const AuditLog = () => {
  const { query, setFilter } = useListQuery(TAB_RULES);
  const { tab } = query.filters;
  const open = isLog(tab) ? tab : LOGS[0].value;
  return (
    <Tabs
      value={open}
      onValueChange={(value: unknown) => {
        if (isLog(value)) {
          setFilter({ filters: { tab: value, action: '' } });
        }
      }}
    >
      <TabsList>
        {LOGS.map(({ value, label }) => (
          <TabsTrigger key={value} value={value}>
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      {LOGS.map(({ value, filters }) => (
        <TabsContent key={value} value={value}>
          <AdminList
            noun="기록"
            rules={TAB_RULES}
            filters={filters}
            columns={AUDIT_COLUMNS}
            keyOf={(shown: ListQuery) => adminKeys.audit(value, shown)}
            fetchPage={(shown) => fetchAudit(value, shown)}
            sortable={false}
          />
        </TabsContent>
      ))}
    </Tabs>
  );
};
