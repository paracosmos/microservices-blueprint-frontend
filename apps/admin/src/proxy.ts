import { createAuthProxy } from '@blueprint/auth/next';

export const proxy = createAuthProxy({
  publicPaths: ['/signin', '/api/auth/*'],
  signInPath: '/signin',
  requiredRole: 'admin',
  forbiddenPath: '/forbidden',
});

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico)$).*)',
  ],
};
