import SitePage from '@/components/layout/SitePage';
import PosterWall from '@/components/home/PosterWall';
import type { HomeActivity } from '@/components/home/types';
import { getHomeActivities } from '@/lib/home-activities';
import { setRouteLocale, type LocaleParams } from '@/i18n/route-locale';
import { pageMetadata, siteUrl } from '@/i18n/metadata';
import { editorial } from '@/i18n/editorial';
import { Breadcrumbs } from '@/components/editorial/Metadata';
import { one, type QueryParams } from '@/lib/directory-query';
import { eventsCalendarPath, eventsJsonPath } from '@/lib/public-events';

export async function generateMetadata({ params, searchParams }: { params: LocaleParams; searchParams: QueryParams }) {
  const locale = setRouteLocale((await params).locale);
  const t = editorial[locale];
  const query = await searchParams;
  return pageMetadata(locale, '/activities', {
    title: t.archive,
    description: t.archiveIntro,
    filtered: Boolean(one(query.q) || one(query.year) || one(query.type ?? query.category)),
    types: {
      'application/ld+json': siteUrl(locale, eventsJsonPath),
      'text/calendar': siteUrl(locale, eventsCalendarPath),
    },
  });
}

function normalizeCatParam(raw: string): 'all' | HomeActivity['categoryKey'] {
  const v = raw.trim().toLowerCase();
  if (v === 'meetup' || v === 'gathering' || v === '例会') return 'gathering';
  if (v === 'live') return 'live';
  if (v === 'tho' || v === 'only') return 'only';
  if (v === 'club' || v === '社团活动') return 'club';
  return 'all';
}

export default async function Archive({
  params,
  searchParams,
}: {
  params: LocaleParams;
  searchParams: QueryParams;
}) {
  const locale = setRouteLocale((await params).locale);
  const t = editorial[locale];
  const [activities, query] = await Promise.all([getHomeActivities(locale), searchParams]);
  const initialQuery = one(query.q);
  const initialYear = one(query.year) || 'all';
  const initialCat = normalizeCatParam(one(query.type ?? query.category));

  return (
    <SitePage locale={locale} path="/activities" query={query}>
      <div className="scta-page-surface">
        <div className="content-wrap page-crumb-wrap">
          <Breadcrumbs locale={locale} trail={[[t.archive, '/activities']]} />
        </div>
        <PosterWall
          locale={locale}
          activities={activities}
          initialExpanded
          initialCat={initialCat}
          initialYear={initialYear}
          initialQuery={initialQuery}
          asMainPage
          introText={t.archiveIntro}
        />
      </div>
    </SitePage>
  );
}
