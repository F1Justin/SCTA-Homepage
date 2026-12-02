import SitePage from '@/components/layout/SitePage';
import { getActivityBySlug, getActivitySummaries, getAllActivitySlugs } from '@/lib/content';
import { getEventFacts } from '@/lib/event-facts';
import ActivityAnnouncements, { announcementSectionId } from '@/components/ActivityAnnouncements';
import PosterViewer from '@/components/PosterViewer';
import { getPathname } from '@/i18n/navigation';
import { getActivityAnnouncements } from '@/lib/activity-announcements';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { setRouteLocale } from '@/i18n/route-locale';
import { formatActivityDate, parseActivityDate, ACTIVITY_TIME_ZONE } from '@/i18n/activity-date';
import { pageMetadata, siteUrl, SITE_URL } from '@/i18n/metadata';
import { editorial } from '@/i18n/editorial';
import { Breadcrumbs, JsonLd } from '@/components/editorial/Metadata';
import { dayKey, eventPath, EventRows } from '@/components/editorial/Events';
import { getSchools } from '@/data/schools';

type Props = { params: Promise<{ id: string; locale: string }> };
export const revalidate = 3600;
export async function generateStaticParams() {
  return (await getAllActivitySlugs()).map((id) => ({ id }));
}
export async function generateMetadata({ params }: Props) {
  const { id, locale: raw } = await params,
    locale = setRouteLocale(raw);
  const e = await getActivityBySlug(id, locale);
  if (!e) notFound();
  return pageMetadata(locale, eventPath(e.slug), {
    title: e.title,
    description: e.description,
    image: e.poster?.src,
  });
}

export default async function ActivityPage({ params }: Props) {
  const { id, locale: raw } = await params,
    locale = setRouteLocale(raw),
    t = editorial[locale];
  const e = await getActivityBySlug(id, locale);
  if (!e) notFound();
  const [notices, all, a] = await Promise.all([
    getActivityAnnouncements(e.slug, locale),
    getActivitySummaries(locale),
    getTranslations({ locale, namespace: 'activities' }),
  ]);
  const facts = getEventFacts(e.slug, locale),
    path = eventPath(e.slug),
    href = (p: string) => getPathname({ locale, href: p });
  const date = e.date,
    url = siteUrl(locale, path);
  const address = facts.address;
  const postal = address && {
    '@type': 'PostalAddress',
    streetAddress: address.streetAddress,
    addressLocality: address.addressLocality,
    addressCountry: address.addressCountry,
  };
  const location = facts.venue && {
    '@type': 'Place',
    name: facts.venue,
    address: address?.kind === 'venue' ? postal : undefined,
    containedInPlace:
      address?.kind === 'campus'
        ? { '@type': 'Place', name: address.placeName, address: postal }
        : undefined,
  };
  const titleParts = e.title.match(/^(.+?)\s*([|｜])\s*(.+)$/);
  const schema = (
    <>
      <Breadcrumbs
        locale={locale}
        trail={[
          [t.archive, '/activities'],
          [e.title, path],
        ]}
      />
      <JsonLd
        data={{
          '@type': 'Event',
          '@id': siteUrl('zh', path) + '#event',
          url,
          name: e.title,
          description: e.description,
          startDate: date,
          endDate: facts.endDate,
          doorTime: facts.doorTime,
          ...(facts.previousStartDate && {
            eventStatus: 'https://schema.org/EventRescheduled',
            previousStartDate: facts.previousStartDate,
          }),
          image: e.poster ? new URL(e.poster.src, SITE_URL).href : undefined,
          location: location || undefined,
          organizer: facts.organizers?.map((name) => ({ '@type': 'Organization', name })),
        }}
      />
    </>
  );
  const members = getSchools(locale).filter((s) => facts.memberIds.includes(s.id));
  const editions = facts.seriesId
    ? all.filter(
        (other) =>
          other.slug !== e.slug && getEventFacts(other.slug, locale).seriesId === facts.seriesId,
      )
    : [];
  const related = (
    <>
      {members.length > 0 && (
        <section className="split-section">
          <h2>{t.relatedClubs}</h2>
          <div className="link-line">
            {members.map((s) => (
              <a key={s.id} href={href('/schools/' + s.id)}>
                {s.name}
              </a>
            ))}
          </div>
        </section>
      )}
      {editions.length > 0 && (
        <section className="home-section">
          <div className="section-heading">
            <h2>{t.series}</h2>
          </div>
          <EventRows events={editions} locale={locale} />
        </section>
      )}
    </>
  );
  if (e.slug === 'jiyouying-vi') {
    const { default: Special } = await import('@/components/jiyouying-vi/JiyouyingVi');
    return (
      <SitePage locale={locale} path={path}>
        {schema}
        <Special activity={e} locale={locale} notices={notices} />
        <div className="wrap special-relations">{related}</div>
      </SitePage>
    );
  }
  const i = all.findIndex((x) => x.slug === e.slug);
  const hasHour = date.includes('T'),
    clock = new Intl.DateTimeFormat(locale, {
      timeZone: ACTIVITY_TIME_ZONE,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
  const upcoming = dayKey(parseActivityDate(date)) >= dayKey(new Date());
  // Section numbers are stable across languages, including when headings contain different scripts.
  const contents: { id: string; title: string }[] = [];
  const article =
    facts.participation?.href === '#visit'
      ? e.contentHtml.replace('<ul>', '<ul id="visit">')
      : e.contentHtml;
  const html = article.replace(
    /<h2\b([^>]*)>([\s\S]*?)<\/h2>/gi,
    (whole, attr: string, title: string) => {
      const existing = attr.match(/\bid="([^"]+)"/)?.[1];
      const sectionId = existing ?? 'section-' + (contents.length + 1);
      contents.push({ id: sectionId, title: title.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&') });
      return existing ? whole : '<h2 id="' + sectionId + '"' + attr + '>' + title + '</h2>';
    },
  );
  return (
    <SitePage locale={locale} path={path}>
      <article className="wrap inner-page record">
        {schema}
        <a className="backlink" href={href('/activities')}>
          {t.archive}
        </a>
        <header className="record-head">
          <div>
            <p className="record-kicker">{e.category?.label}</p>
            <h1 lang={e.contentLocale}>
              {titleParts ? (
                <>
                  {titleParts[1]}
                  <span className="visually-hidden"> {titleParts[2]} </span>
                  <span className="record-subtitle">{titleParts[3]}</span>
                </>
              ) : (
                e.title
              )}
            </h1>
            {locale !== 'zh' && (
              <a className="original-link" href={getPathname({ locale: 'zh', href: path })}>
                {t.original} · <span lang="zh">{e.originalTitle}</span>
              </a>
            )}
            <dl className="facts">
              <dt>{t.when}</dt>
              <dd>
                <time dateTime={date}>
                  {formatActivityDate(date, locale)}
                  {hasHour && ' · ' + clock.format(parseActivityDate(date))}
                </time>
                {facts.endDate && (
                  <>
                    {' '}
                    –{' '}
                    <time dateTime={facts.endDate}>
                      {dayKey(parseActivityDate(facts.endDate)) !==
                        dayKey(parseActivityDate(date)) &&
                        formatActivityDate(facts.endDate, locale) + ' '}
                      {facts.endDate.includes('T') &&
                        clock.format(parseActivityDate(facts.endDate))}
                    </time>
                  </>
                )}
                {hasHour && <small> ({t.dateZone})</small>}
              </dd>
              {facts.doorTime && (
                <>
                  <dt>{t.doors}</dt>
                  <dd>
                    <time dateTime={facts.doorTime}>
                      {clock.format(parseActivityDate(facts.doorTime))}
                    </time>
                  </dd>
                </>
              )}
              {facts.venue && (
                <>
                  <dt>{t.venue}</dt>
                  <dd>{facts.venue}</dd>
                </>
              )}
              {address && (
                <>
                  <dt>{address.kind === 'campus' ? t.campusAddress : t.streetAddress}</dt>
                  <dd>
                    <a className="under" href={address.source}>
                      {address.streetAddress}
                    </a>
                  </dd>
                </>
              )}
              {facts.organizers?.length && (
                <>
                  <dt>{t.organizer}</dt>
                  <dd>{facts.organizers.join(' · ')}</dd>
                </>
              )}
            </dl>
            {facts.note && <p className="fact-note">{facts.note}</p>}
            <div className="link-line event-actions">
              {upcoming && facts.participation && (
                <a href={facts.participation.href} className="ink-button">
                  {facts.participation.label}
                </a>
              )}
              {notices.length > 0 && (
                <a className="under" href={'#' + announcementSectionId}>
                  {a('announcementsCount', { count: notices.length })}
                </a>
              )}
            </div>
          </div>
          {e.poster && (
            <figure className="record-poster">
              <PosterViewer
                poster={e.poster}
                preview={
                  e.poster.src.startsWith('/')
                    ? '/prints/' + encodeURIComponent(e.slug) + '-display.webp'
                    : undefined
                }
                alt={e.title}
                viewOriginalLabel={a('viewOriginalPoster')}
                openOriginalLabel={a('openOriginal')}
                closeLabel={a('close')}
              />
            </figure>
          )}
        </header>
        <div className="article-layout">
          <div className="article-index">
            <h2>{t.eventEntry}</h2>
            <nav aria-label={t.navigate}>
              {contents.map((c) => (
                <a key={c.id} href={'#' + c.id} lang={e.contentLocale}>
                  {c.title}
                </a>
              ))}
              {notices.length > 0 && <a href={'#' + announcementSectionId}>{t.notices}</a>}
              {editions.length > 0 && <a href="#related">{t.series}</a>}
            </nav>
          </div>
          <div>
            <div
              className="reading"
              lang={e.contentLocale}
              dangerouslySetInnerHTML={{ __html: html }}
            />
            <ActivityAnnouncements
              notices={notices}
              locale={locale}
              title={t.notices}
              slug={e.slug}
            />
          </div>
        </div>
        <div id="related">{related}</div>
        <nav className="record-links" aria-label={t.archive}>
          {[all[i - 1], all[i + 1]].map((event, index) => {
            return (
              event && (
                <a key={event.slug} href={href(eventPath(event.slug))}>
                  <span>{index === 0 ? a('previousActivity') : a('nextActivity')}</span>
                  <strong lang={event.contentLocale}>{event.title}</strong>
                </a>
              )
            );
          })}
        </nav>
      </article>
    </SitePage>
  );
}
