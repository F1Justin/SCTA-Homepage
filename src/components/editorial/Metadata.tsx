import { editorial } from '@/i18n/editorial';
import { siteUrl, SITE_URL } from '@/i18n/metadata';
import type { Locale } from '@/i18n/routing';
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(
          /</g,
          '\\u003c',
        ),
      }}
    />
  );
}
export function Breadcrumbs({ locale, trail }: { locale: Locale; trail: [string, string][] }) {
  const items: [string, string][] = [[editorial[locale].home, '/'], ...trail];
  return (
    <JsonLd
      data={{
        '@type': 'BreadcrumbList',
        itemListElement: items.map(([name, href], i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name,
          item: siteUrl(locale, href),
        })),
      }}
    />
  );
}
export function Organization({ locale }: { locale: Locale }) {
  return (
    <JsonLd
      data={{
        '@type': 'Organization',
        '@id': SITE_URL + '/#organization',
        name: editorial[locale].rights,
        alternateName: ['SCTA', 'Shanghai Collegiate Touhou Association'],
        url: SITE_URL,
        foundingDate: '2023-11',
        logo: SITE_URL + '/icons/icon-512x512.png',
        sameAs: ['https://space.bilibili.com/188894280'],
      }}
    />
  );
}
