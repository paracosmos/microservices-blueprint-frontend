'use client';

import { createContext, use, useMemo, useState, type ReactNode } from 'react';

interface MemberSearch {
  value: string;
  onSearch: (q: string) => void;
}

const MemberSearchContext = createContext<MemberSearch | null>(null);

/**
 * Holds the member search text while the member pages are open. It can be an
 * email, so it never goes to the address and its history and logs.
 */
export const MemberSearchProvider = ({ children }: { children: ReactNode }) => {
  const [value, setValue] = useState('');
  const search = useMemo(() => ({ value, onSearch: setValue }), [value]);
  return <MemberSearchContext value={search}>{children}</MemberSearchContext>;
};

export const useMemberSearch = () => {
  const search = use(MemberSearchContext);
  if (!search) {
    throw new Error('useMemberSearch needs a MemberSearchProvider');
  }
  return search;
};
