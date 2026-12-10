import { createStore } from 'zustand/vanilla';

export interface PreferencesState {
  /** Email of the last sign-in in this tab, to prefill the form after signing out. */
  lastEmail: string;
  setLastEmail: (email: string) => void;
}

/** One store per provider, so server renders never share state between requests. */
export const createPreferencesStore = () =>
  createStore<PreferencesState>()((set) => ({
    lastEmail: '',
    setLastEmail: (lastEmail) => set({ lastEmail }),
  }));

export type PreferencesStore = ReturnType<typeof createPreferencesStore>;
