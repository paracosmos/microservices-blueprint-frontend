import type { AdminPostSummary } from '@blueprint/schema';

/** A post both hidden and deleted counts as deleted, as in the API's filter. */
export const postStatus = ({
  deletedAt,
  hiddenAt,
}: Pick<AdminPostSummary, 'deletedAt' | 'hiddenAt'>) => {
  if (deletedAt) {
    return 'deleted';
  }
  return hiddenAt ? 'hidden' : 'visible';
};
