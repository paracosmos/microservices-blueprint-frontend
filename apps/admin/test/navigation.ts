import { useSyncExternalStore } from 'react';
import { vi } from 'vitest';

/** Stands in for `next/navigation`: the address is the one of `window.history`. */
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());
const listen = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

for (const name of ['pushState', 'replaceState'] as const) {
  const real = window.history[name].bind(window.history);
  window.history[name] = (...args) => {
    real(...args);
    changed();
  };
}

export const useSearchParams = () =>
  new URLSearchParams(
    useSyncExternalStore(listen, () => window.location.search),
  );

export const router = { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() };
export const useRouter = () => router;

/** Opens an address without rendering anything. */
export const visit = (path: string) =>
  window.history.replaceState(null, '', path);
