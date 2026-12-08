const createNextIntlPlugin = require('next-intl/plugin');
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: { SCTA_DOCUMENT_PATHS: JSON.stringify(require('./scripts/document-paths.cjs')()) },
  // Give ordinary browsers, link previewers and preservation crawlers the same <head>.
  htmlLimitedBots: /.*/,
  outputFileTracingRoot: __dirname,
  experimental: { globalNotFound: true },
  async rewrites() {
    // The public Chinese edition shares the same static templates as /en and /ja.
    // Rewrite only document paths. Fonts, originals, manifests and unknown routes keep their own URLs.
    return {
      beforeFiles: [
        { source: '/', destination: '/zh' },
        { source: '/events.json', destination: '/zh/events.json' },
        { source: '/events.ics', destination: '/zh/events.ics' },
        ...['activities', 'activities-library', 'schools', 'about', 'badges'].map((section) => ({
          source: '/' + section + '/:rest*',
          destination: '/zh/' + section + '/:rest*',
        })),
      ],
    };
  },
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'scta-homepage[.]vercel[.]app' }],
        destination: 'https://www.scta.cc/:path*',
        permanent: true,
      },
      { source: '/zh', destination: '/', permanent: true },
      {
        source: '/zh/:rest((?!manifest\\.webmanifest$|sitemap\\.xml$).+)',
        destination: '/:rest',
        permanent: true,
      },
      {
        source: '/:locale(zh|en|ja)/sitemap.xml',
        destination: '/sitemap.xml',
        permanent: true,
      },
      {
        source: '/content/activities/lingang-th03/:art(stage-2-poster|schedule).jpg',
        destination: '/content/activities/lingang-th03/:art-full.webp',
        permanent: true,
      },
    ];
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
          { key: 'X-XSS-Protection', value: '0' },
          { key: 'Content-Security-Policy', value: "base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'" },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
    ];
  },
};

module.exports = withNextIntl(nextConfig);
