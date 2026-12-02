import SitePage from '@/components/layout/SitePage';
import { getActivitySummaries } from '@/lib/content';
import { getEventFacts } from '@/lib/event-facts';
import { getSchools } from '@/data/schools';
import { setRouteLocale, type LocaleParams } from '@/i18n/route-locale';
import { pageMetadata } from '@/i18n/metadata';
import { editorial } from '@/i18n/editorial';
import { routing } from '@/i18n/routing';
import { getPathname } from '@/i18n/navigation';
import { parseActivityDate } from '@/i18n/activity-date';
import { EventRows, dayKey } from '@/components/editorial/Events';
import { Breadcrumbs } from '@/components/editorial/Metadata';
import { one, norm, type QueryParams } from '@/lib/directory-query';

export async function generateMetadata({ params }: { params: LocaleParams }) {
  const locale = setRouteLocale((await params).locale),
    t = editorial[locale];
  return pageMetadata(locale, '/activities', { title: t.archive, description: t.archiveIntro });
}

export default async function Archive({
  params,
  searchParams,
}: {
  params: LocaleParams;
  searchParams: QueryParams;
}) {
  const locale = setRouteLocale((await params).locale),
    t = editorial[locale];
  const [events, query] = await Promise.all([getActivitySummaries(locale), searchParams]);
  const q = one(query.q),
    year = one(query.year),
    kind = one(query.type ?? query.category);
  const aliases = new Map<string, string[]>();
  if (q) {
    await Promise.all(
      routing.locales.map(async (l) => {
        const schools = new Map(getSchools(l).map((s) => [s.id, s.name]));
        for (const event of await getActivitySummaries(l)) {
          const f = getEventFacts(event.slug, l);
          const text = [
            event.title,
            f.series,
            f.venue,
            ...f.memberIds.map((id) => schools.get(id)),
          ].join(' ');
          aliases.set(event.slug, [...(aliases.get(event.slug) ?? []), text]);
        }
      }),
    );
  }
  const filtered = !!(q || year || kind);
  const groups = new Map<string, typeof events>();
  const years = new Set<string>(),
    types = new Map<string, string>();
  let count = 0;
  for (const e of events) {
    const y = dayKey(parseActivityDate(e.date)).slice(0, 4);
    years.add(y);
    if (e.category) types.set(e.category.id, e.category.label);
    if ((year && y !== year) || (kind && e.category?.id !== kind)) continue;
    if (q && !norm((aliases.get(e.slug) ?? []).join(' ')).includes(norm(q))) continue;
    if (!groups.has(y)) groups.set(y, []);
    groups.get(y)!.push(e);
    count++;
  }
  const href = getPathname({ locale, href: '/activities' });
  return (
    <SitePage locale={locale} path="/activities" query={query}>
      <div className="wrap inner-page">
        <Breadcrumbs locale={locale} trail={[[t.archive, '/activities']]} />
        <header className="page-intro">
          <h1>{t.archive}</h1>
          <p>{t.archiveIntro}</p>
        </header>
        <form className="filterbar" role="search" aria-label={t.find} action={href} method="get">
          <label className="search-field">
            <span>{t.find}</span>
            <input name="q" type="search" defaultValue={q} placeholder={t.query} />
          </label>
          <label>
            <span>{t.year}</span>
            <select name="year" defaultValue={year}>
              <option value="">{t.anyYear}</option>
              {Array.from(years, (y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </label>
          <label>
            <span>{t.kind}</span>
            <select name="type" defaultValue={kind}>
              <option value="">{t.anyKind}</option>
              {Array.from(types, ([id, name]) => (
                <option value={id} key={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button className="ink-button" type="submit">
            {t.search}
          </button>
        </form>
        <div className="archive-meta">
          <p>
            {count} {t.results}
          </p>
          {filtered ? (
            <a className="under" href={href}>
              {t.reset}
            </a>
          ) : (
            <nav aria-label={t.years}>
              {Array.from(years, (y) => (
                <a key={y} href={'#year-' + y}>
                  {y}
                </a>
              ))}
            </nav>
          )}
        </div>
        {Array.from(groups, ([y, list]) => (
          <section key={y} className="archive-year" id={'year-' + y}>
            <h2>{y}</h2>
            <EventRows locale={locale} events={list} />
          </section>
        ))}
        {!count && <p className="empty-state">{t.none}</p>}
      </div>
    </SitePage>
  );
}
