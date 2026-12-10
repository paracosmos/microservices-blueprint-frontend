import { beforeEach, describe, expect, it } from 'vitest';

import { usePreferencesStore } from './preferences-store';

describe('usePreferencesStore', () => {
  beforeEach(() => {
    localStorage.clear();
    usePreferencesStore.setState({ lastEmail: '' });
  });

  it('remembers the last email and persists it', () => {
    usePreferencesStore.getState().setLastEmail('kim@example.com');

    expect(usePreferencesStore.getState().lastEmail).toBe('kim@example.com');
    expect(localStorage.getItem('blueprint-web-preferences')).toContain(
      'kim@example.com',
    );
  });
});
