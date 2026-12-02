const createNextIntlPlugin = require('next-intl/plugin');
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: __dirname,
  experimental: { globalNotFound: true },
  async redirects() {
    return [{
      source: '/:locale/sitemap.xml',
      destination: '/sitemap.xml',
      permanent: true,
    }, {
      source: '/content/activities/lingang-th03/:art(stage-2-poster|schedule).jpg',
      destination: '/content/activities/lingang-th03/:art-full.webp',
      permanent: true,
    }];
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [64, 96, 128, 192, 256, 320, 400, 512],
    minimumCacheTTL: 60 * 60 * 24 * 30, // 30天
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-XSS-Protection', value: '1; mode=block' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },
}

module.exports = withNextIntl(nextConfig)
