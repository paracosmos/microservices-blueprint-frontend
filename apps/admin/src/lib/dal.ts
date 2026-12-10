import { requireSession } from '@blueprint/auth/next';
import { cache } from 'react';

const ADMIN = {
  signInPath: '/signin',
  role: 'admin',
  forbiddenPath: '/forbidden',
};

/** Admin session for pages and server actions; the proxy check alone is only optimistic. */
export const verifyAdmin = cache(() => requireSession(ADMIN));
