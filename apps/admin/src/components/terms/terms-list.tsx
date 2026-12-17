'use client';

import { Badge } from '@blueprint/ui/components/badge';

import { AdminList, rulesOf } from '@/components/admin-list';
import type { Column } from '@/components/data-table';
import { adminKeys, fetchTerms } from '@/lib/admin-api';
import { formatTime } from '@/lib/format';

import { kindLabel, TERMS_KINDS } from './terms-kinds';

const FILTERS = [{ name: 'kind', label: '종류', options: TERMS_KINDS }];
const RULES = rulesOf(FILTERS);

type TermsRow = Awaited<ReturnType<typeof fetchTerms>>['items'][number];

const COLUMNS: Column<TermsRow>[] = [
  { header: '종류', cell: ({ kind }) => kindLabel(kind) },
  { header: '버전', cell: ({ version }) => version },
  {
    header: '제목',
    cell: ({ title, content }) => (
      <details>
        <summary className="cursor-pointer">{title}</summary>
        <p className="max-w-xl py-2 whitespace-pre-wrap">{content}</p>
      </details>
    ),
  },
  { header: '동의', cell: ({ required }) => (required ? '필수' : '선택') },
  {
    header: '시행 시각',
    cell: ({ effectiveAt, scheduled }) => (
      <span className="flex items-center gap-2">
        {formatTime(effectiveAt)}
        {scheduled && <Badge variant="outline">시행 예정</Badge>}
      </span>
    ),
  },
];

/** Every published version, the last to take effect first. */
export const TermsList = () => (
  <AdminList
    noun="약관"
    rules={RULES}
    filters={FILTERS}
    columns={COLUMNS}
    keyOf={adminKeys.terms}
    fetchPage={fetchTerms}
    dated={false}
    sortable={false}
  />
);
