import type { ReactNode } from 'react';
import type { Locale } from '@/i18n/routing';
import { siteUrl } from '@/i18n/metadata';
import { indexableDocumentPaths } from '@/lib/document-paths';
import { organizationId, websiteId } from '@/lib/public-entities';
import { JsonLd } from '@/components/editorial/Metadata';
import AppHeader from './AppHeader';

export default function SitePage({
  locale,
  path,
  query,
  entityId,
  children,
}: {
  locale: Locale;
  path: string;
  query?: Record<string, string | string[] | undefined>;
  entityId?: string;
  children: ReactNode;
}) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query ?? {})) {
    if (typeof value === 'string') params.append(name, value);
    else value?.forEach((item) => params.append(name, item));
  }
  const search = params.size ? '?' + params.toString() : '';
  const url = siteUrl(locale, path);
  const subject = entityId ?? (path === '/' || path === '/about' ? organizationId : undefined);
  return (
    <>
      <AppHeader locale={locale} path={path} search={search} />
      <main id="main" tabIndex={-1}>
        {indexableDocumentPaths.includes(decodeURIComponent(path)) && (
          <JsonLd data={{
            '@type': ['/activities', '/activities-library', '/schools'].includes(path) ? 'CollectionPage' : 'WebPage',
            '@id': url + '#webpage',
            url,
            inLanguage: locale,
            isPartOf: { '@id': websiteId },
            mainEntity: subject ? { '@id': subject } : undefined,
          }} />
        )}
        {children}
      </main>
    </>
  );
}
