import { useCallback, useEffect, useRef, useState } from 'react';

type Cancelable = { preventDefault: () => void };

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as PromiseLike<unknown> | null)?.then === 'function';

const isCancelable = (value: unknown): value is Cancelable =>
  typeof (value as Cancelable | null)?.preventDefault === 'function';

/**
 * Locks a handler from the moment it returns a promise until that promise settles.
 * A call made while locked is dropped and its event's default action prevented.
 */
function useInFlight() {
  const isLocked = useRef(false);
  const isMounted = useRef(true);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const guard = useCallback(
    <Args extends unknown[]>(handler?: (...args: Args) => unknown) =>
      (...args: Args): void => {
        if (isLocked.current) {
          if (isCancelable(args[0])) {
            args[0].preventDefault();
          }
          return;
        }
        const result = handler?.(...args);
        if (!isThenable(result)) {
          return;
        }
        isLocked.current = true;
        setPending(true);
        const release = () => {
          isLocked.current = false;
          if (isMounted.current) {
            setPending(false);
          }
        };
        // A rejection is shown by the caller's own error state.
        result.then(release, release);
      },
    [],
  );

  return { pending, guard };
}

export { useInFlight };
