import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    '@blueprint/app',
    '@blueprint/ui',
    '@blueprint/auth',
    '@blueprint/editor',
    '@blueprint/flags',
    '@blueprint/schema',
  ],
};

export default nextConfig;
