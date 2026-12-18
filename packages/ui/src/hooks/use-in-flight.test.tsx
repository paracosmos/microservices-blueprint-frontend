import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useInFlight } from './use-in-flight';

describe('useInFlight', () => {
  it('drops calls until the returned promise settles', async () => {
    let resolve!: () => void;
    const task = vi.fn(
      () =>
        new Promise<void>((res) => {
          resolve = res;
        }),
    );
    const { result } = renderHook(() => useInFlight());
    const run = result.current.guard(task);

    act(() => {
      run();
      run();
    });
    expect(task).toHaveBeenCalledTimes(1);
    expect(result.current.pending).toBe(true);

    await act(async () => resolve());
    expect(result.current.pending).toBe(false);
    act(() => run());
    expect(task).toHaveBeenCalledTimes(2);
  });

  it('prevents the default action of a dropped event', () => {
    const { result } = renderHook(() => useInFlight());
    const submit = result.current.guard(
      (_event: { preventDefault: () => void }) => new Promise<void>(() => {}),
    );
    const first = { preventDefault: vi.fn() };
    const second = { preventDefault: vi.fn() };

    act(() => {
      submit(first);
      submit(second);
    });
    expect(first.preventDefault).not.toHaveBeenCalled();
    expect(second.preventDefault).toHaveBeenCalledTimes(1);
  });

  it('unlocks after a rejection without leaving it unhandled', async () => {
    const { result } = renderHook(() => useInFlight());
    const run = result.current.guard(() => Promise.reject(new Error('x')));

    await act(async () => run());
    expect(result.current.pending).toBe(false);
  });

  it('does not lock for a handler that returns nothing', () => {
    const task = vi.fn();
    const { result } = renderHook(() => useInFlight());
    const run = result.current.guard(task);

    act(() => {
      run();
      run();
    });
    expect(task).toHaveBeenCalledTimes(2);
    expect(result.current.pending).toBe(false);
  });
});
