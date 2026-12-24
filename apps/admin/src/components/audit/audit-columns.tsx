import type { AuditEntry } from '@blueprint/schema';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import type { Column } from '@/components/data-table';
import { Person } from '@/components/person';
import { Text } from '@/components/text';
import { Time } from '@/components/time';
import type { TextKey } from '@/i18n/text-key';
import { NONE } from '@/lib/format';
import { MEMBERS_PATH, POSTS_PATH } from '@/lib/routes';

export const MEMBER_ACTIONS = [
  { value: 'member.suspend', label: 'audit.actions.memberSuspend' },
  { value: 'member.unsuspend', label: 'audit.actions.memberUnsuspend' },
  { value: 'member.withdraw', label: 'audit.actions.memberWithdraw' },
  { value: 'terms.publish', label: 'audit.actions.termsPublish' },
  { value: 'terms.translate', label: 'audit.actions.termsTranslate' },
] as const;
export const CONTENT_ACTIONS = [
  { value: 'post.edit', label: 'audit.actions.postEdit' },
  { value: 'post.hide', label: 'audit.actions.postHide' },
  { value: 'post.unhide', label: 'audit.actions.postUnhide' },
  {
    value: 'post.dismiss_reports',
    label: 'audit.actions.postDismissReports',
  },
  { value: 'post.delete', label: 'audit.actions.postDelete' },
  { value: 'comment.delete', label: 'audit.actions.commentDelete' },
  { value: 'file.delete', label: 'audit.actions.fileDelete' },
] as const;
const ACTION_LABELS = new Map<string, TextKey>(
  [...MEMBER_ACTIONS, ...CONTENT_ACTIONS].map(({ value, label }) => [
    value,
    label,
  ]),
);

const DETAIL_LABELS: Record<string, TextKey> = {
  reason: 'fields.reason',
  authorId: 'fields.author',
  ownerId: 'fields.owner',
  kind: 'fields.kind',
  version: 'fields.version',
  locale: 'fields.locale',
  changed: 'fields.changed',
  reports: 'fields.settledReports',
};

/** Names of the parts an edit can change. */
const PART_LABELS: Record<string, TextKey> = {
  title: 'fields.title',
  content: 'fields.content',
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

const Action = ({ action }: AuditEntry) => {
  const label = ACTION_LABELS.get(action);
  return label ? <Text name={label} /> : action;
};

const Detail = ({ detail }: AuditEntry) => {
  const t = useTranslations();
  const labelOf = (name: string) => {
    const label = DETAIL_LABELS[name];
    return label ? t(label) : name;
  };
  const textOf = (name: string, value: unknown) =>
    name === 'changed' && Array.isArray(value)
      ? value
          .map((part) => {
            const label = PART_LABELS[String(part)];
            return label ? t(label) : String(part);
          })
          .join(', ')
      : detailText(value);
  return (
    <ul className="max-w-md whitespace-pre-wrap">
      {Object.entries(detail).map(([name, value]) => (
        <li key={name}>
          {labelOf(name)}: {textOf(name, value)}
        </li>
      ))}
    </ul>
  );
};

export const AUDIT_COLUMNS: Column<AuditEntry>[] = [
  { header: 'fields.time', cell: ({ createdAt }) => <Time at={createdAt} /> },
  { header: 'fields.admin', cell: ({ actorId }) => <Person id={actorId} /> },
  {
    header: 'fields.action',
    cell: (entry) => <Action {...entry} />,
  },
  { header: 'fields.target', cell: Target },
  {
    header: 'fields.detail',
    cell: (entry) => <Detail {...entry} />,
  },
];
