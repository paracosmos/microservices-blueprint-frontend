import type { AuditEntry } from '@blueprint/schema';
import Link from 'next/link';

import type { Column } from '@/components/data-table';
import { Person } from '@/components/person';
import { formatTime, NONE } from '@/lib/format';
import { MEMBERS_PATH, POSTS_PATH } from '@/lib/routes';

export const MEMBER_ACTIONS = [
  { value: 'member.suspend', label: '회원 정지' },
  { value: 'member.unsuspend', label: '회원 정지 해제' },
  { value: 'member.withdraw', label: '회원 탈퇴' },
  { value: 'terms.publish', label: '약관 발행' },
];
export const CONTENT_ACTIONS = [
  { value: 'post.hide', label: '글 숨김' },
  { value: 'post.unhide', label: '글 숨김 해제' },
  { value: 'post.delete', label: '글 삭제' },
  { value: 'comment.delete', label: '댓글 삭제' },
  { value: 'file.delete', label: '파일 삭제' },
];
const ACTION_LABELS = new Map(
  [...MEMBER_ACTIONS, ...CONTENT_ACTIONS].map(({ value, label }) => [
    value,
    label,
  ]),
);

const DETAIL_LABELS: Record<string, string> = {
  reason: '사유',
  authorId: '작성자',
  ownerId: '소유자',
  kind: '종류',
  version: '버전',
};

const detailText = (value: unknown) => {
  if (value === null || value === undefined) {
    return NONE;
  }
  return typeof value === 'string' ? value : JSON.stringify(value);
};

/** Pages that can show the target of an entry. */
const TARGET_PATHS: Record<string, string> = {
  member: MEMBERS_PATH,
  post: POSTS_PATH,
};

const Target = ({ targetType, targetId }: AuditEntry) => {
  const path = TARGET_PATHS[targetType];
  return path ? (
    <Link
      href={`${path}/${encodeURIComponent(targetId)}`}
      className="underline-offset-4 hover:underline"
    >
      {targetId}
    </Link>
  ) : (
    targetId
  );
};

export const AUDIT_COLUMNS: Column<AuditEntry>[] = [
  { header: '시각', cell: ({ createdAt }) => formatTime(createdAt) },
  { header: '관리자', cell: ({ actorId }) => <Person id={actorId} /> },
  {
    header: '동작',
    cell: ({ action }) => ACTION_LABELS.get(action) ?? action,
  },
  { header: '대상', cell: Target },
  {
    header: '상세',
    cell: ({ detail }) => (
      <ul className="max-w-md whitespace-pre-wrap">
        {Object.entries(detail).map(([name, value]) => (
          <li key={name}>
            {DETAIL_LABELS[name] ?? name}: {detailText(value)}
          </li>
        ))}
      </ul>
    ),
  },
];
