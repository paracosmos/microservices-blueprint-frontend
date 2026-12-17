import { Badge } from '@blueprint/ui/components/badge';

const STATUSES = {
  active: { label: '활성', variant: 'secondary' },
  suspended: { label: '정지', variant: 'destructive' },
  withdrawn: { label: '탈퇴', variant: 'outline' },
  visible: { label: '보임', variant: 'secondary' },
  hidden: { label: '숨김', variant: 'destructive' },
  deleted: { label: '삭제됨', variant: 'outline' },
  pending: { label: '업로드 대기', variant: 'outline' },
} as const;

export type Status = keyof typeof STATUSES;

/** Filter options for these statuses. */
export const statusOptions = (...statuses: Status[]) =>
  statuses.map((value) => ({ value, label: STATUSES[value].label }));

export const StatusBadge = ({ status }: { status: Status }) => (
  <Badge variant={STATUSES[status].variant}>{STATUSES[status].label}</Badge>
);
