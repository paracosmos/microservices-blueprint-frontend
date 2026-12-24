import { ListError } from '@blueprint/app/list-controls';
import { useTranslations } from 'next-intl';

import { Button } from '@blueprint/ui/components/button';

import { readErrorText } from '@/lib/admin-errors';

interface QueryErrorProps {
  query: { error: unknown; refetch: () => unknown };
}

/** Why reading failed. Shown above what was read before, so an open dialog stays. */
export const QueryError = ({ query }: QueryErrorProps) => {
  const t = useTranslations();
  const { key, values } = readErrorText(query.error);
  return (
    <ListError
      message={t(key, values)}
      action={
        <Button variant="outline" size="sm" onClick={() => query.refetch()}>
          {t('list.retry')}
        </Button>
      }
    />
  );
};
