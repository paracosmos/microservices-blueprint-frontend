import { createBackendProxy } from '@blueprint/auth/next';

const proxy = createBackendProxy({ requiredRole: 'admin' });

export {
  proxy as DELETE,
  proxy as GET,
  proxy as PATCH,
  proxy as POST,
  proxy as PUT,
};
