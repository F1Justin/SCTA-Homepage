import { editorial } from '@/i18n/editorial';
import { siteUrl } from '@/i18n/metadata';
import { organization, organizationId, websiteId } from '@/lib/public-entities';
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
export function SiteIdentity({ locale }: { locale: Locale }) {
  return (
    <JsonLd
      data={{
        '@graph': [
          organization(locale),
          {
            '@type': 'WebSite',
            '@id': websiteId,
            url: siteUrl('zh', '/'),
            name: editorial[locale].rights,
            inLanguage: ['zh', 'en', 'ja'],
            publisher: { '@id': organizationId },
          },
        ],
      }}
    />
  );
}
