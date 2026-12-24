import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    '@blueprint/app',
    '@blueprint/ui',
    '@blueprint/auth',
    '@blueprint/editor',
    '@blueprint/i18n',
    '@blueprint/schema',
  ],
};

export default createNextIntlPlugin()(nextConfig);
