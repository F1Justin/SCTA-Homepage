import SitePage from '@/components/layout/SitePage';
import InteractiveCrest from '@/components/InteractiveCrest';
import { notFound } from 'next/navigation';
import { getSchools } from '@/data/schools';
import { getActivitySummaries } from '@/lib/content';
import { getEventFacts } from '@/lib/event-facts';
import { getPathname } from '@/i18n/navigation';
import { setRouteLocale } from '@/i18n/route-locale';
import { editorial } from '@/i18n/editorial';
import { pageMetadata, schoolShareImage } from '@/i18n/metadata';
import { EventRows } from '@/components/editorial/Events';
import { Breadcrumbs, JsonLd } from '@/components/editorial/Metadata';
import { schoolEntity, schoolId } from '@/lib/public-entities';

type Props = { params: Promise<{ id: string; locale: string }> };

export function generateStaticParams() {
  return getSchools('zh').map(({ id }) => ({ id }));
}

export async function generateMetadata({ params }: Props) {
  const { id, locale: raw } = await params;
  const locale = setRouteLocale(raw);
  const t = editorial[locale];
  const school = getSchools(locale).find((s) => s.id === id);
  if (!school) notFound();
  return pageMetadata(locale, '/schools/' + id, {
    title: school.name,
    description: [school.name, t.schools, ...school.groups.map((g) => g.name)].join(' / '),
    image: schoolShareImage(id),
  });
}

export default async function SchoolPage({ params }: Props) {
  const { id, locale: raw } = await params;
  const locale = setRouteLocale(raw);
  const t = editorial[locale];
  const school = getSchools(locale).find((s) => s.id === id);
  if (!school) notFound();

  const events = (await getActivitySummaries(locale)).filter((e) =>
    getEventFacts(e.slug, locale).memberIds.includes(id),
  );
  const href = (p: string) => getPathname({ locale, href: p });
  const campusGroups = school.groups.filter((g) => g.kind === 'campus');
  const eventGroups = school.groups.filter((g) => g.kind === 'event');
  const groupLabels = {
    zh: { campus: '校内群', event: '活动 / 游客群' },
    en: { campus: 'Campus groups', event: 'Event & visitor groups' },
    ja: { campus: '学内グループ', event: 'イベント・一般参加グループ' },
  }[locale];

  const renderGroups = (list: typeof school.groups) => (
    <div className="school-group-grid">
      {list.map((g) => (
        <article key={g.name} className="school-group-card" lang={g.contentLocale}>
          <div className="school-group-card-head">
            <h3>{g.name}</h3>
            {/^\d+$/.test(g.number) && (
              <span className="school-group-qq">
                {t.qq} <b>{g.number}</b>
              </span>
            )}
          </div>
          {g.description && <p>{g.description}</p>}
        </article>
      ))}
    </div>
  );

  return (
    <SitePage locale={locale} path={'/schools/' + id} entityId={schoolId(id)}>
      <div className="scta-page-surface school-detail-page">
        <JsonLd data={schoolEntity(school, locale)} />
        <div className="content-wrap">
          <Breadcrumbs
            locale={locale}
            trail={[
              [t.schools, '/schools'],
              [school.name, '/schools/' + id],
            ]}
          />
          <a className="detail-backlink" href={href('/schools')}>
            ← {t.allSchools}
          </a>

          <header className="school-detail-hero">
            <div className="school-detail-crest-box">
              <InteractiveCrest
                schoolId={school.id}
                src={school.logo}
                alt={school.name}
                locale={locale}
                className="school-detail-crest"
                size={240}
              />
            </div>
            <div>
              <p className="school-detail-kicker">{t.schools}</p>
              <h1 lang={school.contentLocale}>{school.name}</h1>
            </div>
          </header>

          {campusGroups.length > 0 && (
            <section className="detail-section">
              <h2 className="detail-section-title">{groupLabels.campus}</h2>
              {renderGroups(campusGroups)}
            </section>
          )}
          {eventGroups.length > 0 && (
            <section className="detail-section">
              <h2 className="detail-section-title">{groupLabels.event}</h2>
              {renderGroups(eventGroups)}
            </section>
          )}
          {!school.groups.length && (
            <section className="detail-section">
              <h2 className="detail-section-title">{t.publicGroups}</h2>
              <p className="school-no-contact">
                {t.noContact}{' '}
                <a className="under" href={href('/about') + '#contact'}>
                  {t.contact}
                </a>
              </p>
            </section>
          )}

          {events.length > 0 && (
            <section className="detail-section">
              <h2 className="detail-section-title">{t.related}</h2>
              <EventRows events={events} locale={locale} />
            </section>
          )}
        </div>
      </div>
    </SitePage>
  );
}
