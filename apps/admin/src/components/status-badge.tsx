import { useTranslations } from 'next-intl';

import { Badge } from '@blueprint/ui/components/badge';

/** The look of each status. */
const STATUSES = {
  active: 'secondary',
  suspended: 'destructive',
  withdrawn: 'outline',
  visible: 'secondary',
  hidden: 'destructive',
  deleted: 'outline',
  pending: 'outline',
} as const;

export type Status = keyof typeof STATUSES;

/** Filter options for these statuses. */
export const statusOptions = (...statuses: Status[]) =>
  statuses.map((value) => ({ value, label: `statuses.${value}` as const }));

export const StatusBadge = ({ status }: { status: Status }) => {
  const t = useTranslations('statuses');
  return <Badge variant={STATUSES[status]}>{t(status)}</Badge>;
};
