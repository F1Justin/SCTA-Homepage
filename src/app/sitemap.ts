import type { MetadataRoute } from 'next';
import { indexableDocumentPaths } from '@/lib/document-paths';
import { alternateUrls, siteUrl } from '@/i18n/metadata';
import { routing } from '@/i18n/routing';

export default function sitemap(): MetadataRoute.Sitemap {
  return indexableDocumentPaths.map(path => path.split('/').map(encodeURIComponent).join('/')).sort().flatMap((pathname) => {
    const languages = alternateUrls(pathname);
    return routing.locales.map((locale) => ({
      url: siteUrl(locale, pathname),
      alternates: { languages },
    }));
  });
}
