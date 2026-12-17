import type { ReactNode } from 'react';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@blueprint/ui/components/table';

export interface Column<T> {
  header: string;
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
}: DataTableProps<T>) =>
  rows.length === 0 ? (
    <p className="text-muted-foreground">표시할 항목이 없습니다.</p>
  ) : (
    <div className="rounded-lg border aria-busy:opacity-60" aria-busy={stale}>
      <Table aria-label={label}>
        <TableHeader>
          <TableRow>
            {columns.map(({ header }) => (
              <TableHead key={header} scope="col">
                {header}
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
