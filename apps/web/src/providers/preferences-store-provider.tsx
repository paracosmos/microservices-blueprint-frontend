'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';

import {
  createPreferencesStore,
  type PreferencesState,
  type PreferencesStore,
} from '@/stores/preferences-store';

const PreferencesStoreContext = createContext<PreferencesStore | null>(null);

export const PreferencesStoreProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const [store] = useState(createPreferencesStore);
  return (
    <PreferencesStoreContext.Provider value={store}>
      {children}
    </PreferencesStoreContext.Provider>
  );
};

export const usePreferencesStore = <T,>(
  selector: (state: PreferencesState) => T,
): T => {
  const store = useContext(PreferencesStoreContext);
  if (!store) {
    throw new Error('usePreferencesStore needs a PreferencesStoreProvider');
  }
  return useStore(store, selector);
};
