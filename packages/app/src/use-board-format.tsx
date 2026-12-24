'use client';

import { useFormatter, useTranslations } from 'next-intl';

const AUTHOR_ID_LENGTH = 8;

/** Authors, dates and counts of the board in the language of the screen. */
export const useBoardFormat = () => {
  const t = useTranslations('posts');
  const format = useFormatter();
  return {
    /** The author's nickname, else a short, stable label from the author id. */
    author: (authorId: string, nickname?: string | null) =>
      nickname ??
      t('unnamedAuthor', { id: authorId.slice(0, AUTHOR_ID_LENGTH) }),
    /** The time zone is named, as it is not the reader's own. */
    date: (ms: number) =>
      `${format.dateTime(ms, { dateStyle: 'medium', timeStyle: 'short' })} UTC`,
    /** A count with digit grouping, as 1,200. */
    count: (n: number) => format.number(n),
  };
};
