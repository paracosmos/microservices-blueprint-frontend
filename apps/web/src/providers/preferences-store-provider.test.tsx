import { act, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  PreferencesStoreProvider,
  usePreferencesStore,
} from './preferences-store-provider';

describe('PreferencesStoreProvider', () => {
  it('shares one store with the components below it', () => {
    const { result } = renderHook(
      () => ({
        lastEmail: usePreferencesStore((state) => state.lastEmail),
        setLastEmail: usePreferencesStore((state) => state.setLastEmail),
      }),
      { wrapper: PreferencesStoreProvider },
    );
    act(() => result.current.setLastEmail('kim@example.com'));
    expect(result.current.lastEmail).toBe('kim@example.com');
  });

  it('refuses a hook used outside the provider', () => {
    const Orphan = () => (
      <p>{usePreferencesStore((state) => state.lastEmail)}</p>
    );
    expect(() => render(<Orphan />)).toThrow('PreferencesStoreProvider');
    expect(screen.queryByText('kim@example.com')).toBeNull();
  });
});
