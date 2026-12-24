'use client';

import { useListQuery } from '@blueprint/app/use-list-query';
import type { ListQuery } from '@blueprint/app/list-query';
import { useTranslations } from 'next-intl';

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
  { name: 'action', label: 'fields.action', options },
  { name: 'actorId', label: 'fields.adminId' },
  { name: 'targetId', label: 'fields.targetId' },
];

const LOGS = [
  {
    value: 'members',
    label: 'audit.members',
    filters: filtersFor(MEMBER_ACTIONS),
  },
  {
    value: 'content',
    label: 'audit.content',
    filters: filtersFor(CONTENT_ACTIONS),
  },
] as const;

/** Every filter of both logs and the open tab, so that moving keeps the rest. */
const TAB_RULES = rulesOf([
  ...filtersFor([...MEMBER_ACTIONS, ...CONTENT_ACTIONS]),
  { name: 'tab', label: 'fields.log', options: LOGS },
]);

const isLog = (value: unknown): value is AuditLogName =>
  LOGS.some((log) => log.value === value);

/** The logs of the two services, each in its own tab: they are stored and paged apart. */
export const AuditLog = () => {
  const t = useTranslations();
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
            {t(label)}
          </TabsTrigger>
        ))}
      </TabsList>
      {LOGS.map(({ value, filters }) => (
        <TabsContent key={value} value={value}>
          <AdminList
            items="audit"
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
