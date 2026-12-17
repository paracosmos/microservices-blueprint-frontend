'use client';

import type { AdminFile } from '@blueprint/schema';

import { AdminList, rulesOf } from '@/components/admin-list';
import type { Column } from '@/components/data-table';
import { Person } from '@/components/person';
import { ActionButton } from '@/components/reason-dialog';
import { StatusBadge, statusOptions } from '@/components/status-badge';
import { adminKeys, fetchAdminFiles, removeContent } from '@/lib/admin-api';
import { formatSize, formatTime, NONE } from '@/lib/format';

const FILTERS = [
  {
    name: 'status',
    label: '상태',
    options: statusOptions('pending', 'active', 'deleted'),
  },
  { name: 'ownerId', label: '소유자 id' },
];
const RULES = rulesOf(FILTERS);

const COLUMNS: Column<AdminFile>[] = [
  {
    header: '이름',
    cell: ({ fileName, url, status }) =>
      // A pending upload has an address too, but nothing confirmed behind it.
      url && status === 'active' ? (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="underline-offset-4 hover:underline"
        >
          {fileName ?? '파일 열기'}
        </a>
      ) : (
        (fileName ?? NONE)
      ),
  },
  { header: '형식', cell: ({ mimeType }) => mimeType ?? NONE },
  { header: '크기', cell: ({ size }) => formatSize(size) },
  { header: '소유자', cell: ({ ownerId }) => <Person id={ownerId} /> },
  { header: '상태', cell: ({ status }) => <StatusBadge status={status} /> },
  { header: '올린 날', cell: ({ createdAt }) => formatTime(createdAt) },
  {
    header: '관리',
    // Also for a deleted file: its upload address may have been used again.
    cell: ({ id, fileName, status }) => (
      <ActionButton
        destructive
        label="삭제"
        accessibleLabel={`삭제: ${fileName ?? id}`}
        title="이 파일을 삭제할까요?"
        description={
          status === 'deleted'
            ? '이미 삭제한 파일입니다. 같은 주소로 다시 올라온 파일이 있으면 지웁니다.'
            : '되돌릴 수 없습니다. 이 파일을 넣은 글에서는 이미지가 깨져 보입니다.'
        }
        notFoundMessage="이미 정리된 파일입니다."
        action={() => removeContent('files', id)}
      />
    ),
  },
];

export const FileList = () => (
  <AdminList
    noun="파일"
    rules={RULES}
    filters={FILTERS}
    columns={COLUMNS}
    keyOf={adminKeys.files}
    fetchPage={fetchAdminFiles}
  />
);
