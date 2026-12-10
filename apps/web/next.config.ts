import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@blueprint/ui', '@blueprint/auth', '@blueprint/schema'],
};

export default nextConfig;
