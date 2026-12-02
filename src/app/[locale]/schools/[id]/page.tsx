import Image from 'next/image';
import SitePage from '@/components/layout/SitePage';
import { notFound } from 'next/navigation';
import { getSchools } from '@/data/schools';
import { getActivitySummaries } from '@/lib/content';
import { getEventFacts } from '@/lib/event-facts';
import { getPathname } from '@/i18n/navigation';
import { setRouteLocale } from '@/i18n/route-locale';
import { editorial } from '@/i18n/editorial';
import { pageMetadata } from '@/i18n/metadata';
import { EventRows } from '@/components/editorial/Events';
import { Breadcrumbs } from '@/components/editorial/Metadata';
type Props = { params: Promise<{ id: string; locale: string }> };
export function generateStaticParams() {
  return getSchools('zh').map(({ id }) => ({ id }));
}
export async function generateMetadata({ params }: Props) {
  const { id, locale: raw } = await params,
    locale = setRouteLocale(raw),
    t = editorial[locale];
  const school = getSchools(locale).find((s) => s.id === id);
  if (!school) notFound();
  return pageMetadata(locale, '/schools/' + id, {
    title: school.name,
    description: [school.name, t.schools, ...school.groups.map((g) => g.name)].join(' · '),
    image: school.logo,
  });
}
export default async function SchoolPage({ params }: Props) {
  const { id, locale: raw } = await params,
    locale = setRouteLocale(raw),
    t = editorial[locale];
  const school = getSchools(locale).find((s) => s.id === id);
  if (!school) notFound();
  const events = (await getActivitySummaries(locale)).filter((e) =>
    getEventFacts(e.slug, locale).memberIds.includes(id),
  );
  const href = (p: string) => getPathname({ locale, href: p });
  return (
    <SitePage locale={locale} path={'/schools/' + id}>
      <div className="wrap inner-page">
        <Breadcrumbs
          locale={locale}
          trail={[
            [t.schools, '/schools'],
            [school.name, '/schools/' + id],
          ]}
        />
        <a className="backlink" href={href('/schools')}>
          {t.allSchools}
        </a>
        <header className="school-heading">
          <Image unoptimized src={school.logo} width="128" height="128" alt="" />
          <h1 lang={school.contentLocale}>{school.name}</h1>
        </header>
        <section className="split-section">
          <h2>{t.publicGroups}</h2>
          <div>
            {school.groups.map((g) => (
              <article key={g.name} className="group-entry" lang={g.contentLocale}>
                <h3>{g.name}</h3>
                <p>{g.description}</p>
                {/^\d+$/.test(g.number) && (
                  <p className="qq-number">
                    {t.qq} <b>{g.number}</b>
                  </p>
                )}
              </article>
            ))}
            {!school.groups.length && (
              <p>
                {t.noContact}{' '}
                <a className="under" href={href('/about') + '#contact'}>
                  {t.contact}
                </a>
              </p>
            )}
          </div>
        </section>
        {events.length > 0 && (
          <section className="home-section">
            <div className="section-heading">
              <h2>{t.related}</h2>
            </div>
            <EventRows events={events} locale={locale} />
          </section>
        )}
      </div>
    </SitePage>
  );
}
