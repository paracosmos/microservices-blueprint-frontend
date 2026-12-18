import { useCallback, useRef, useState } from 'react';

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof value === 'object' &&
  value !== null &&
  'then' in value &&
  typeof value.then === 'function';

const isCancelable = (
  value: unknown,
): value is { preventDefault: () => void } =>
  typeof value === 'object' &&
  value !== null &&
  'preventDefault' in value &&
  typeof value.preventDefault === 'function';

/**
 * Locks a handler from the moment it returns a promise until that promise settles.
 * A call made while locked is dropped and its event's default action prevented.
 */
function useInFlight() {
  const isLocked = useRef(false);
  const [pending, setPending] = useState(false);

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
          setPending(false);
        };
        // Rejections are swallowed: the caller shows its own error state.
        result.then(release, release);
      },
    [],
  );

  return { pending, guard };
}

export { useInFlight };
