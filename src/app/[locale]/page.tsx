import Image from 'next/image';
import SitePage from '@/components/layout/SitePage';
import { getActivitySummaries } from '@/lib/content';
import { getSchools } from '@/data/schools';
import { setRouteLocale, type LocaleParams } from '@/i18n/route-locale';
import { pageMetadata } from '@/i18n/metadata';
import { editorial } from '@/i18n/editorial';
import { getPathname } from '@/i18n/navigation';
import { formatActivityDate, parseActivityDate } from '@/i18n/activity-date';
import { dayKey, eventPath, EventRows } from '@/components/editorial/Events';
import { Organization } from '@/components/editorial/Metadata';

export const revalidate = 3600;
export async function generateMetadata({ params }: { params: LocaleParams }) {
  return pageMetadata(setRouteLocale((await params).locale), '/');
}
const posterTitles = { zh: '往届海报', en: 'From the poster archive', ja: '歴代のポスター' };
const posterSelection = ['mingzhuyan-2026', 'live-东方光华语-03', '东方南堂界遇'];

export default async function Home({ params }: { params: LocaleParams }) {
  const locale = setRouteLocale((await params).locale),
    t = editorial[locale];
  const href = (p: string) => getPathname({ locale, href: p });
  const events = await getActivitySummaries(locale);
  const today = dayKey(new Date());
  const upcoming = events.filter((e) => dayKey(parseActivityDate(e.date)) >= today).reverse();
  const programme = (upcoming.length ? upcoming : events).slice(0, 3);
  const pick = posterSelection.flatMap((slug) => events.filter((e) => e.slug === slug && e.poster));
  const schools = getSchools(locale).slice(0, 4);
  return (
    <SitePage locale={locale} path="/">
      <div className="front wrap">
        <Organization locale={locale} />
        <section id="hero" className="cover-spread">
          <div className="cover-copy">
            <h1>
              {t.masthead.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </h1>
            <p className="standfirst">{t.intro}</p>
            {upcoming[0] && (
              <a className="next-event" href={href(eventPath(upcoming[0].slug))}>
                <span>
                  {t.next}{' '}
                  <time dateTime={upcoming[0].date}>
                    {formatActivityDate(upcoming[0].date,locale)}
                  </time>
                </span>
                <strong lang={upcoming[0].contentLocale}>{upcoming[0].title}</strong>
              </a>
            )}
          </div>
          <figure className="cover-art">
            <a href={href(eventPath('jiyouying-vi')) + '#artwork'}>
              <picture>
                <source
                  media="(max-width: 660px)"
                  srcSet="/content/activities/jiyouying-vi/stage-small.webp"
                />
                <img
                  src="/content/activities/jiyouying-vi/stage.webp"
                  alt={t.photo}
                  width="1920"
                  height="1104"
                  fetchPriority="high"
                />
              </picture>
              <span className="art-caption">
                <strong>{t.featured}</strong>
                <span>{t.artwork}</span>
              </span>
            </a>
          </figure>
        </section>
        <section id="activities" className="home-section">
          <div className="section-heading">
            <h2>{upcoming.length ? t.programme : t.recent}</h2>
            <a className="under" href={href('/activities')}>
              {t.all}
            </a>
          </div>
          <EventRows events={programme} locale={locale} large />
        </section>
        {pick.length > 0 && (
          <section className="home-section">
            <div className="section-heading">
              <h2>{posterTitles[locale]}</h2>
              <a className="under" href={href('/activities')}>
                {t.archive}
              </a>
            </div>
            <div className="poster-selection">
              {pick.map((e) => (
                <a key={e.slug} href={href(eventPath(e.slug))}>
                  <div className="print-mat">
                    <Image
                      unoptimized
                      src={'/prints/' + encodeURIComponent(e.slug) + '-display.webp'}
                      width={e.poster!.width}
                      height={e.poster!.height}
                      alt=""
                      loading="lazy"
                    />
                  </div>
                  <div className="print-title">
                    <h3 lang={e.contentLocale}>{e.title}</h3>
                    <time dateTime={e.date}>{formatActivityDate(e.date, locale)}</time>
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}
        <section id="schools" className="home-section">
          <div className="section-heading">
            <h2>{t.communities}</h2>
            <a className="under" href={href('/schools')}>
              {t.allSchools}
            </a>
          </div>
          <div className="member-strip">
            {schools.map((s) => (
              <a key={s.id} href={href('/schools/' + s.id)}>
                <Image unoptimized src={s.logo} width="58" height="58" loading="lazy" alt="" />
                <span>{s.name}</span>
              </a>
            ))}
          </div>
        </section>
        <div className="front-info">
          <section id="about">
            <h2>
              <a href={href('/about')}>{t.about}</a>
            </h2>
            <p>{t.aboutIntro}</p>
          </section>
          <section id="contact">
            <h2>{t.join}</h2>
            <p>{t.joinText}</p>
            <a className="under" href={href('/about') + '#contact'}>
              {t.portal}
            </a>
          </section>
        </div>
      </div>
    </SitePage>
  );
}
