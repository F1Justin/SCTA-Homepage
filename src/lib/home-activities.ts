import { getActivitySummaries } from '@/lib/content';
import { getEventFacts } from '@/lib/event-facts';
import { getSchools } from '@/data/schools';
import { routing, type Locale } from '@/i18n/routing';
import { getPathname } from '@/i18n/navigation';
import { parseActivityDate } from '@/i18n/activity-date';
import { dayKey, eventPath } from '@/components/editorial/Events';
import { homeCopy } from '@/components/home/copy';
import type { HomeActivity } from '@/components/home/types';

export function resolveActivityCategory(
  slug: string,
  originalTitle: string,
  categoryId: string | undefined,
  locale: Locale,
) {
  const c = homeCopy[locale];
  const facts = getEventFacts(slug, locale);
  const isMingzhu = facts.seriesId === 'mingzhuyan' || /明珠宴/.test(originalTitle);
  const categoryKey: HomeActivity['categoryKey'] = isMingzhu
    ? 'only'
    : categoryId === 'tho'
      ? 'only'
      : categoryId === 'live'
        ? 'live'
        : categoryId === 'club'
          ? 'club'
          : 'gathering';
  const categoryLabel = c.cats[categoryKey];
  const prominence: HomeActivity['prominence'] = isMingzhu ? 'featured' : 'normal';
  return { categoryKey, categoryLabel, isMingzhu, prominence };
}

export async function getHomeActivities(locale: Locale): Promise<HomeActivity[]> {
  const href = (p: string) => getPathname({ locale, href: p });

  const [allByLocale, rawSchools] = await Promise.all([
    Promise.all(routing.locales.map((l) => getActivitySummaries(l))),
    Promise.resolve(getSchools(locale)),
  ]);

  const localeIndex = routing.locales.indexOf(locale);
  const rawEvents = allByLocale[localeIndex];
  const schoolById = new Map(rawSchools.map((s) => [s.id, s]));
  const schoolMapsByLocale = routing.locales.map(
    (l) => new Map(getSchools(l).map((s) => [s.id, s.name])),
  );

  // Build multilingual search index per slug so cross-locale queries work seamlessly
  const searchMap = new Map<string, string[]>();
  routing.locales.forEach((l, idx) => {
    const sm = schoolMapsByLocale[idx];
    for (const ev of allByLocale[idx]) {
      const f = getEventFacts(ev.slug, l);
      const bucket = searchMap.get(ev.slug) ?? [];
      bucket.push(
        ev.title,
        ev.originalTitle,
        f.series ?? '',
        f.venue ?? '',
        f.summary ?? '',
        ...(f.organizers ?? []),
        ...f.memberIds.map((id) => sm.get(id) ?? ''),
      );
      searchMap.set(ev.slug, bucket);
    }
  });

  const today = dayKey(new Date());

  return rawEvents.map((e) => {
    const facts = getEventFacts(e.slug, locale);
    const d = parseActivityDate(e.date);
    const dk = dayKey(d);
    const { categoryKey, categoryLabel, isMingzhu, prominence } = resolveActivityCategory(
      e.slug,
      e.originalTitle,
      e.category?.id,
      locale,
    );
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
      prominence,
      venue: facts.venue || '',
      schools: schoolNames,
      schoolIds: facts.memberIds,
      hostLabel,
      summary: facts.summary || '',
      searchText: [...(searchMap.get(e.slug) ?? []), dk, hostLabel].join(' ').toLowerCase(),
      posterSrc,
      width: e.poster?.width ?? 0,
      height: e.poster?.height ?? 0,
      upcoming: dk >= today,
      href: href(eventPath(e.slug)),
    };
  });
}
