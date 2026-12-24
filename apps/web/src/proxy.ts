import { createAuthProxy } from '@blueprint/auth/next';

export const proxy = createAuthProxy({
  publicPaths: [
    '/signin',
    '/signup',
    '/password-reset',
    '/api/auth/*',
    '/sw.js',
  ],
  // Reading the board needs no account; writing does, and the backend checks it again.
  // The mailed link opens without a session too. An expired access token is renewed, so the header still knows the member.
  publicReadPaths: [
    '/',
    '/privacy',
    '/terms',
    '/posts',
    '/posts/*',
    '/verify-email',
    '/api/backend/api/v1/posts',
    '/api/backend/api/v1/posts/*',
  ],
  signInPath: '/signin',
  showsPhotos: true,
});

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico)$).*)',
  ],
};
