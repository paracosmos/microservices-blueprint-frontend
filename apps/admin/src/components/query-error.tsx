import { ListError } from '@blueprint/app/list-controls';

import { Button } from '@blueprint/ui/components/button';

import { readErrorMessage } from '@/lib/admin-errors';

interface QueryErrorProps {
  query: { error: unknown; refetch: () => unknown };
}

/** Why reading failed. Shown above what was read before, so an open dialog stays. */
export const QueryError = ({ query }: QueryErrorProps) => (
  <ListError
    message={readErrorMessage(query.error)}
    action={
      <Button variant="outline" size="sm" onClick={() => query.refetch()}>
        다시 시도
      </Button>
    }
  />
);
