'use client';

import type { AdminFile } from '@blueprint/schema';
import { useTranslations } from 'next-intl';

import { AdminList, rulesOf } from '@/components/admin-list';
import type { Column } from '@/components/data-table';
import { Person } from '@/components/person';
import { ActionButton } from '@/components/reason-dialog';
import { StatusBadge, statusOptions } from '@/components/status-badge';
import { Text } from '@/components/text';
import { Time } from '@/components/time';
import { adminKeys, fetchAdminFiles, removeContent } from '@/lib/admin-api';
import { formatSize, NONE } from '@/lib/format';

const FILTERS = [
  {
    name: 'status',
    label: 'fields.status',
    options: statusOptions('pending', 'active', 'deleted'),
  },
  { name: 'ownerId', label: 'fields.ownerId' },
] as const;
const RULES = rulesOf(FILTERS);

const DeleteFile = ({
  file: { id, fileName, status },
}: {
  file: AdminFile;
}) => {
  const t = useTranslations('remove');
  return (
    <ActionButton
      destructive
      label={t('label')}
      accessibleLabel={t('named', { name: fileName ?? id })}
      title={t('file.title')}
      description={t(status === 'deleted' ? 'file.again' : 'file.description')}
      notFoundMessage={t('file.gone')}
      action={() => removeContent('files', id)}
    />
  );
};

const COLUMNS: Column<AdminFile>[] = [
  {
    header: 'fields.name',
    cell: ({ fileName, url, status }) =>
      // A pending upload has an address too, but nothing confirmed behind it.
      url && status === 'active' ? (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="underline-offset-4 hover:underline"
        >
          {fileName ?? <Text name="openFile" />}
        </a>
      ) : (
        (fileName ?? NONE)
      ),
  },
  { header: 'fields.type', cell: ({ mimeType }) => mimeType ?? NONE },
  { header: 'fields.size', cell: ({ size }) => formatSize(size) },
  { header: 'fields.owner', cell: ({ ownerId }) => <Person id={ownerId} /> },
  {
    header: 'fields.status',
    cell: ({ status }) => <StatusBadge status={status} />,
  },
  {
    header: 'fields.uploaded',
    cell: ({ createdAt }) => <Time at={createdAt} />,
  },
  {
    header: 'fields.manage',
    // Also for a deleted file: its upload address may have been used again.
    cell: (file) => <DeleteFile file={file} />,
  },
];

export const FileList = () => (
  <AdminList
    items="files"
    rules={RULES}
    filters={FILTERS}
    columns={COLUMNS}
    keyOf={adminKeys.files}
    fetchPage={fetchAdminFiles}
  />
);
