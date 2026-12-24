'use client';

import { Badge } from '@blueprint/ui/components/badge';

import { AdminList, rulesOf } from '@/components/admin-list';
import type { Column } from '@/components/data-table';
import { Text } from '@/components/text';
import { Time } from '@/components/time';
import { adminKeys, fetchTerms } from '@/lib/admin-api';

import { kindKey, TERMS_KINDS } from './terms-kinds';
import { Translations } from './translate-button';

const FILTERS = [
  { name: 'kind', label: 'fields.kind', options: TERMS_KINDS },
] as const;
const RULES = rulesOf(FILTERS);

type TermsRow = Awaited<ReturnType<typeof fetchTerms>>['items'][number];

const COLUMNS: Column<TermsRow>[] = [
  { header: 'fields.kind', cell: ({ kind }) => <Text name={kindKey(kind)} /> },
  { header: 'fields.version', cell: ({ version }) => version },
  {
    header: 'fields.title',
    cell: ({ title, content }) => (
      <details>
        <summary className="cursor-pointer">{title}</summary>
        <p className="max-w-xl py-2 whitespace-pre-wrap">{content}</p>
      </details>
    ),
  },
  {
    header: 'fields.consent',
    cell: ({ required }) => (
      <Text name={required ? 'termsList.required' : 'termsList.optional'} />
    ),
  },
  {
    header: 'fields.effectiveAt',
    cell: ({ effectiveAt, scheduled }) => (
      <span className="flex items-center gap-2">
        <Time at={effectiveAt} />
        {scheduled && (
          <Badge variant="outline">
            <Text name="termsList.scheduled" />
          </Badge>
        )}
      </span>
    ),
  },
  {
    header: 'fields.translations',
    cell: (terms) => <Translations terms={terms} />,
  },
];

/** Every published version, the last to take effect first. */
export const TermsList = () => (
  <AdminList
    items="terms"
    rules={RULES}
    filters={FILTERS}
    columns={COLUMNS}
    keyOf={adminKeys.terms}
    fetchPage={fetchTerms}
    dated={false}
    sortable={false}
  />
);
