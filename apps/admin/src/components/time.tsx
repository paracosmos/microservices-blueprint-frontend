import { useBoardFormat } from '@blueprint/app/use-board-format';

import { NONE } from '@/lib/format';

/** A time the API gives in milliseconds or as RFC 3339, if it has one. */
export const Time = ({ at }: { at: number | string | null | undefined }) => {
  const { date } = useBoardFormat();
  return at === null || at === undefined ? NONE : date(new Date(at).getTime());
};
