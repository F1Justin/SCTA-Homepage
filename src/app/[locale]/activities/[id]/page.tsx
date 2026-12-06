import Image from 'next/image';
import SitePage from '@/components/layout/SitePage';
import { getActivityBySlug, getActivitySummaries, getAllActivitySlugs } from '@/lib/content';
import { getEventFacts } from '@/lib/event-facts';
import { resolveActivityCategory } from '@/lib/home-activities';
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
import { homeCopy } from '@/components/home/copy';
import { Breadcrumbs, JsonLd } from '@/components/editorial/Metadata';
import { dayKey, eventPath, EventRows } from '@/components/editorial/Events';
import { getSchools } from '@/data/schools';

type Props = { params: Promise<{ id: string; locale: string }> };
export const revalidate = 3600;

export async function generateStaticParams() {
  return (await getAllActivitySlugs()).map((id) => ({ id }));
}

export async function generateMetadata({ params }: Props) {
  const { id, locale: raw } = await params;
  const locale = setRouteLocale(raw);
  const e = await getActivityBySlug(id, locale);
  if (!e) notFound();
  return pageMetadata(locale, eventPath(e.slug), {
    title: e.title,
    description: e.description,
    image: e.poster?.src,
  });
}

export default async function ActivityPage({ params }: Props) {
  const { id, locale: raw } = await params;
  const locale = setRouteLocale(raw);
  const t = editorial[locale];
  const hc = homeCopy[locale];
  const e = await getActivityBySlug(id, locale);
  if (!e) notFound();

  const [notices, all, a] = await Promise.all([
    getActivityAnnouncements(e.slug, locale),
    getActivitySummaries(locale),
    getTranslations({ locale, namespace: 'activities' }),
  ]);

  const facts = getEventFacts(e.slug, locale);
  const path = eventPath(e.slug);
  const href = (p: string) => getPathname({ locale, href: p });
  const date = e.date;
  const url = siteUrl(locale, path);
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

  const relatedBlocks = (
    <>
      {members.length > 0 && (
        <section className="detail-section">
          <h2 className="detail-section-title">{t.relatedClubs}</h2>
          <div className="detail-club-chips">
            {members.map((s) => (
              <a key={s.id} className="detail-club-chip" href={href('/schools/' + s.id)}>
                <Image
                  unoptimized
                  src={s.logo}
                  width={36}
                  height={36}
                  alt=""
                  className="detail-club-crest"
                />
                <span lang={s.contentLocale}>{s.name}</span>
              </a>
            ))}
          </div>
        </section>
      )}
      {editions.length > 0 && (
        <section className="detail-section" id="related">
          <h2 className="detail-section-title">{t.series}</h2>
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
        <div className="scta-page-surface detail-special-wrap">
          <div className="content-wrap">{relatedBlocks}</div>
        </div>
      </SitePage>
    );
  }

  const i = all.findIndex((x) => x.slug === e.slug);
  const { categoryKey, categoryLabel } = resolveActivityCategory(
    e.slug,
    e.originalTitle,
    e.category?.id,
    locale,
  );
  const catCls =
    categoryKey === 'only'
      ? 'tab-crimson'
      : categoryKey === 'live'
        ? 'tab-gold'
        : categoryKey === 'club'
          ? 'tab-sky'
          : 'tab-ink';

  const hasHour = date.includes('T');
  const clock = new Intl.DateTimeFormat(locale, {
    timeZone: ACTIVITY_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const upcoming = dayKey(parseActivityDate(date)) >= dayKey(new Date());

  const article =
    facts.participation?.href === '#visit'
      ? e.contentHtml.replace('<ul>', '<ul id="visit">')
      : e.contentHtml;

  const isWidePoster = Boolean(
    e.poster && e.poster.width > 0 && e.poster.height > 0 && e.poster.width / e.poster.height >= 1.25,
  );

  const posterNode = e.poster ? (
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
  ) : (
    <div className="detail-text-plaque">
      <div className="poster-text-plaque">
        <span className="plaque-badge">{hc.textRecord}</span>
        <div className="plaque-big" lang={e.contentLocale}>
          {e.title}
        </div>
        {facts.summary && <div style={{ fontSize: 15, opacity: 0.85 }}>{facts.summary}</div>}
      </div>
    </div>
  );

  const titleParts = e.title.match(/^(.+?)\s*([|｜])\s*(.+)$/);

  const headingBlock = (
    <header className="detail-header">
      <div className="detail-badges">
        <span className={`detail-cat-badge ${catCls}`}>{categoryLabel}</span>
        {upcoming && <span className="detail-cat-badge tab-crimson">{hc.upcomingTag}</span>}
      </div>
      <h1 className="detail-title" lang={e.contentLocale}>
        {titleParts ? (
          <>
            {titleParts[1]}
            <span className="visually-hidden"> {titleParts[2]} </span>
            <span className="detail-subtitle">{titleParts[3]}</span>
          </>
        ) : (
          e.title
        )}
      </h1>
      {locale !== 'zh' && (
        <a className="detail-original-link" href={getPathname({ locale: 'zh', href: path })}>
          {t.original} · <span lang="zh">{e.originalTitle}</span>
        </a>
      )}
    </header>
  );

  const factsPlinth = (
    <section className="detail-facts-plinth" aria-label={t.eventEntry}>
      <dl className="detail-facts">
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
                {dayKey(parseActivityDate(facts.endDate)) !== dayKey(parseActivityDate(date)) &&
                  formatActivityDate(facts.endDate, locale) + ' '}
                {facts.endDate.includes('T') && clock.format(parseActivityDate(facts.endDate))}
              </time>
            </>
          )}
          {hasHour && <small className="detail-tz"> ({t.dateZone})</small>}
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
              <a className="under" href={address.source} target="_blank" rel="noreferrer">
                {address.streetAddress}
              </a>
            </dd>
          </>
        )}
        {facts.organizers?.length ? (
          <>
            <dt>{t.organizer}</dt>
            <dd>{facts.organizers.join(' · ')}</dd>
          </>
        ) : null}
      </dl>
      {facts.note && <p className="detail-fact-note">{facts.note}</p>}
      {(upcoming && facts.participation) || notices.length > 0 ? (
        <div className="detail-actions">
          {upcoming && facts.participation && (
            <a href={facts.participation.href} className="scta-btn scta-btn-primary">
              {facts.participation.label}
            </a>
          )}
          {notices.length > 0 && (
            <a className="scta-btn scta-btn-secondary" href={'#' + announcementSectionId}>
              {a('announcementsCount', { count: notices.length })} ↓
            </a>
          )}
        </div>
      ) : null}
    </section>
  );

  const prevNextNav = (
    <nav className="detail-prevnext" aria-label={t.archive}>
      {all[i - 1] ? (
        <a className="detail-pn-card" href={href(eventPath(all[i - 1].slug))}>
          <span className="detail-pn-label">← {a('previousActivity')}</span>
          <strong lang={all[i - 1].contentLocale}>{all[i - 1].title}</strong>
        </a>
      ) : (
        <span />
      )}
      {all[i + 1] ? (
        <a className="detail-pn-card is-next" href={href(eventPath(all[i + 1].slug))}>
          <span className="detail-pn-label">{a('nextActivity')} →</span>
          <strong lang={all[i + 1].contentLocale}>{all[i + 1].title}</strong>
        </a>
      ) : null}
    </nav>
  );

  return (
    <SitePage locale={locale} path={path}>
      <article className="scta-page-surface detail-page">
        <div className="content-wrap">
          {schema}
          <a className="detail-backlink" href={href('/activities')}>
            ← {t.archive}
          </a>

          {isWidePoster ? (
            <>
              <div className="detail-wide-hero">
                {headingBlock}
                <figure className="detail-wide-poster">{posterNode}</figure>
              </div>
              <div className="detail-wide-body">
                <div className="detail-main-col">
                  <div
                    className="reading detail-reading"
                    lang={e.contentLocale}
                    dangerouslySetInnerHTML={{ __html: article }}
                  />
                  <ActivityAnnouncements
                    notices={notices}
                    locale={locale}
                    title={t.notices}
                    slug={e.slug}
                  />
                  {relatedBlocks}
                </div>
                <aside className="detail-wide-aside">
                  <div className="detail-sticky">{factsPlinth}</div>
                </aside>
              </div>
            </>
          ) : (
            <div className="detail-portrait-grid">
              <aside className="detail-poster-col">
                <figure className="detail-sticky">{posterNode}</figure>
              </aside>
              <div className="detail-main-col">
                {headingBlock}
                {factsPlinth}
                <div
                  className="reading detail-reading"
                  lang={e.contentLocale}
                  dangerouslySetInnerHTML={{ __html: article }}
                />
                <ActivityAnnouncements
                  notices={notices}
                  locale={locale}
                  title={t.notices}
                  slug={e.slug}
                />
                {relatedBlocks}
              </div>
            </div>
          )}

          {prevNextNav}
        </div>
      </article>
    </SitePage>
  );
}
