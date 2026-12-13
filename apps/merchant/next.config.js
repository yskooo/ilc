/** @type {import('next').NextConfig} */
const apiBase = process.env.MERCHANT_API_URL || (process.env.NODE_ENV === 'production' ? 'https://islandlivingchannel-digital.vercel.app/api' : 'http://localhost:3000/api');

module.exports = {
  reactStrictMode: true,
  transpilePackages: ['@ilc/shared'],
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiBase}/:path*` }];
  },
};
