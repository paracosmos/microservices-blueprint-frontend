import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    '@blueprint/app',
    '@blueprint/ui',
    '@blueprint/auth',
    '@blueprint/editor',
    '@blueprint/flags',
    '@blueprint/i18n',
    '@blueprint/schema',
  ],
  // A service worker script is checked for updates on each visit: never cache it.
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
        ],
      },
    ];
  },
};

export default createNextIntlPlugin()(nextConfig);
