import type { MetadataRoute } from 'next';
import { indexableDocumentPaths } from '@/lib/document-paths';
import { alternateUrls, siteUrl } from '@/i18n/metadata';
import { routing } from '@/i18n/routing';
import { getActivityAnnouncements } from '@/lib/activity-announcements';
import { getEventFacts } from '@/lib/event-facts';
import { parseActivityDate } from '@/i18n/activity-date';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries = await Promise.all([...indexableDocumentPaths].sort().map(async (path) => {
    const slug = path.match(/^\/activities\/([^/]+)$/)?.[1];
    const pathname = path.split('/').map(encodeURIComponent).join('/');
    const languages = alternateUrls(pathname);
    const notices = slug ? await getActivityAnnouncements(slug, 'zh') : [];
    const reviewed = slug ? getEventFacts(slug, 'zh').revisedOn : undefined;
    const knownDates = [notices[0]?.date, reviewed].filter((value): value is string => Boolean(value));
    const times = knownDates.map(value => parseActivityDate(value).getTime());
    const lastModified = times.length ? new Date(Math.max(...times)) : undefined;
    return routing.locales.map((locale) => ({
      url: siteUrl(locale, pathname),
      alternates: { languages },
      lastModified,
    }));
  }));
  return entries.flat();
}
