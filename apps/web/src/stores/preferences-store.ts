import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface PreferencesState {
  /** Email of the last successful sign-in, to prefill the form. */
  lastEmail: string;
  setLastEmail: (email: string) => void;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      lastEmail: '',
      setLastEmail: (lastEmail) => set({ lastEmail }),
    }),
    {
      name: 'blueprint-web-preferences',
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
