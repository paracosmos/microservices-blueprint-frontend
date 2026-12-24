import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@blueprint/ui/components/table';

import type { TextKey } from '@/i18n/text-key';

export interface Column<T> {
  header: TextKey;
  cell: (row: T) => ReactNode;
}

interface DataTableProps<T> {
  label: string;
  columns: readonly Column<T>[];
  rows: readonly T[];
  /** The rows are of another page, until this one arrives. */
  stale?: boolean;
}

export const DataTable = <T extends { id: string }>({
  label,
  columns,
  rows,
  stale = false,
}: DataTableProps<T>) => {
  const t = useTranslations();
  return rows.length === 0 ? (
    <p className="text-muted-foreground">{t('lists.empty')}</p>
  ) : (
    <div className="rounded-lg border aria-busy:opacity-60" aria-busy={stale}>
      <Table aria-label={label}>
        <TableHeader>
          <TableRow>
            {columns.map(({ header }) => (
              <TableHead key={header} scope="col">
                {t(header)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              {columns.map(({ header, cell }) => (
                <TableCell key={header}>{cell(row)}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
};
