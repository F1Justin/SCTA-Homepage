import SitePage from '@/components/layout/SitePage';
import HomeExperience from '@/components/home/HomeExperience';
import type { HomeActivity, HomeSchool } from '@/components/home/types';
import { homeCopy } from '@/components/home/copy';
import { getActivitySummaries } from '@/lib/content';
import { getEventFacts } from '@/lib/event-facts';
import { getSchools } from '@/data/schools';
import { setRouteLocale, type LocaleParams } from '@/i18n/route-locale';
import { pageMetadata } from '@/i18n/metadata';
import { getPathname } from '@/i18n/navigation';
import { parseActivityDate } from '@/i18n/activity-date';
import { dayKey, eventPath } from '@/components/editorial/Events';
import { Organization } from '@/components/editorial/Metadata';

export const revalidate = 3600;

export async function generateMetadata({ params }: { params: LocaleParams }) {
  return pageMetadata(setRouteLocale((await params).locale), '/');
}

export default async function Home({ params }: { params: LocaleParams }) {
  const locale = setRouteLocale((await params).locale);
  const c = homeCopy[locale];
  const href = (p: string) => getPathname({ locale, href: p });

  const [rawEvents, rawSchools] = await Promise.all([
    getActivitySummaries(locale),
    Promise.resolve(getSchools(locale)),
  ]);

  const schoolById = new Map(rawSchools.map((s) => [s.id, s]));
  const today = dayKey(new Date());

  const activities: HomeActivity[] = rawEvents.map((e) => {
    const facts = getEventFacts(e.slug, locale);
    const d = parseActivityDate(e.date);
    const dk = dayKey(d);
    const isMingzhu = facts.seriesId === 'mingzhuyan' || /明珠宴/.test(e.originalTitle);
    const categoryKey: HomeActivity['categoryKey'] = isMingzhu
      ? 'only'
      : e.category?.id === 'tho'
        ? 'only'
        : e.category?.id === 'live'
          ? 'live'
          : e.category?.id === 'club'
            ? 'club'
            : 'gathering';
    const categoryLabel =
      categoryKey === 'only' ? c.cats.only : e.category?.label || c.cats[categoryKey];
    const schoolNames = facts.memberIds
      .map((id) => schoolById.get(id)?.name)
      .filter((n): n is string => Boolean(n));
    const hostLabel =
      schoolNames.length > 0
        ? ''
        : facts.organizers?.[0] ||
          (isMingzhu
            ? locale === 'zh'
              ? '上海高校东方联合会'
              : locale === 'ja'
                ? '上海高校東方連合会'
                : 'SCTA'
            : '');
    const posterSrc = e.poster
      ? e.poster.src.startsWith('/')
        ? '/prints/' + encodeURIComponent(e.slug) + '-display.webp'
        : e.poster.src
      : null;

    return {
      slug: e.slug,
      title: e.title,
      contentLocale: e.contentLocale,
      date: dk,
      year: dk.slice(0, 4),
      categoryKey,
      categoryLabel,
      venue: facts.venue || '',
      schools: schoolNames,
      schoolIds: facts.memberIds,
      hostLabel,
      summary: facts.summary || '',
      posterSrc,
      width: e.poster?.width ?? 0,
      height: e.poster?.height ?? 0,
      upcoming: dk >= today,
      href: href(eventPath(e.slug)),
    };
  });

  const upcoming = activities.filter((a) => a.upcoming).reverse();
  const programme = (upcoming.length ? upcoming : activities).slice(0, 3);
  const schools: HomeSchool[] = rawSchools.map((s) => ({
    ...s,
    href: href('/schools/' + s.id),
  }));

  return (
    <SitePage locale={locale} path="/">
      <Organization locale={locale} />
      <HomeExperience
        locale={locale}
        activities={activities}
        programme={programme}
        hasUpcoming={upcoming.length > 0}
        schools={schools}
        libraryHref={href('/activities-library')}
      />
    </SitePage>
  );
}
