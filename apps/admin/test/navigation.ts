import { startTransition, useEffect, useState } from 'react';
import { vi } from 'vitest';

/** Stands in for `next/navigation`: the address is the one of `window.history`. */
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());
const listen = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

for (const name of ['pushState', 'replaceState'] as const) {
  const real = window.history[name].bind(window.history);
  window.history[name] = (...args) => {
    real(...args);
    changed();
  };
}

/** Follows the address in a transition, as Next does. */
export const useSearchParams = () => {
  const [search, setSearch] = useState(() => window.location.search);
  useEffect(
    () =>
      listen(() => startTransition(() => setSearch(window.location.search))),
    [],
  );
  return new URLSearchParams(search);
};

export const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() };
export const useRouter = () => router;

/** Opens an address without rendering anything. */
export const visit = (path: string) =>
  window.history.replaceState(null, '', path);
