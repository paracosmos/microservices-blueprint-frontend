'use client';

import { retryList } from '@blueprint/app/api-error';
import type { ListQuery } from '@blueprint/app/list-query';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import { buttonVariants } from '@blueprint/ui/components/button';

import { DataTable } from '@/components/data-table';
import { adminKeys, fetchAudit } from '@/lib/admin-api';
import { readErrorMessage } from '@/lib/admin-errors';
import { AUDIT_PATH } from '@/lib/routes';

import { AUDIT_COLUMNS } from './audit-columns';

const latestOf = (targetId: string): ListQuery => ({
  q: '',
  from: '',
  to: '',
  sort: '',
  page: 0,
  filters: { targetId },
});

/** The latest changes administrators made to one member. */
export const AuditTrail = ({ targetId }: { targetId: string }) => {
  const query = latestOf(targetId);
  const entries = useQuery({
    queryKey: adminKeys.audit('members', query),
    queryFn: () => fetchAudit('members', query),
    retry: retryList,
  });
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-heading text-lg font-semibold">감사 기록</h2>
        <Link
          href={`${AUDIT_PATH}?${new URLSearchParams({ targetId })}`}
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
        >
          감사 로그에서 보기
        </Link>
      </div>
      {entries.isError && (
        <p role="alert" className="text-sm text-destructive">
          {readErrorMessage(entries.error)}
        </p>
      )}
      {entries.isSuccess && (
        <DataTable
          label="감사 기록"
          columns={AUDIT_COLUMNS}
          rows={entries.data.items}
        />
      )}
    </section>
  );
};
