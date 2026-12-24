import { useBoardFormat } from '@blueprint/app/use-board-format';
import Link from 'next/link';

import { NONE } from '@/lib/format';
import { MEMBERS_PATH } from '@/lib/routes';

interface PersonProps {
  id: string | null | undefined;
  nickname?: string | null;
}

/** A member by name, leading to the member's page. */
export const Person = ({ id, nickname }: PersonProps) => {
  const { author } = useBoardFormat();
  return id ? (
    <Link
      href={`${MEMBERS_PATH}/${encodeURIComponent(id)}`}
      className="underline-offset-4 hover:underline"
    >
      {author(id, nickname)}
    </Link>
  ) : (
    NONE
  );
};
