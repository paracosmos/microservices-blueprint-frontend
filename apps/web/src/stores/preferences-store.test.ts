import { describe, expect, it } from 'vitest';

import { createPreferencesStore } from './preferences-store';

describe('createPreferencesStore', () => {
  it('remembers the last email in memory only', () => {
    const store = createPreferencesStore();
    store.getState().setLastEmail('kim@example.com');

    expect(store.getState().lastEmail).toBe('kim@example.com');
    expect(localStorage.length).toBe(0);
  });

  it('gives every provider its own state', () => {
    const first = createPreferencesStore();
    first.getState().setLastEmail('kim@example.com');

    expect(createPreferencesStore().getState().lastEmail).toBe('');
  });
});
