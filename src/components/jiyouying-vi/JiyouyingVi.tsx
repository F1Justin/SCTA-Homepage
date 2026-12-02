import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { ACTIVITY_TIME_ZONE, parseActivityDate } from '@/i18n/activity-date';
import { getPathname, Link } from '@/i18n/navigation';
import { getEventFacts } from '@/lib/event-facts';
import { editorial } from '@/i18n/editorial';
import type { Locale } from '@/i18n/routing';
import type { Activity } from '@/types/content';
import type { ActivityAnnouncement } from '@/lib/activity-announcements';
import ActivityAnnouncements, { announcementSectionId } from '@/components/ActivityAnnouncements';
import ArtworkViewer from './ArtworkViewer';
import styles from './jiyouying-vi.module.css';

const assets = '/content/activities/jiyouying-vi';
const ticketSite = 'https://ticket.f1justin.com';

const program = [
  ['doors'],
  ['instruments', 'winds'],
  ['opening'],
  ['quiz'],
  ['raffle'],
  ['vocals', 'scream'],
  ['stg'],
  ['guitar', 'loveSong'],
  ['dj', 'medley'],
  ['ftg', 'hisoutensoku'],
  ['rhythm', 'rhythmGames'],
  ['photo'],
  ['racing'],
  ['raffle'],
  ['vocals', 'songs'],
  ['openStage'],
] as const;

export default async function JiyouyingVi({
  activity,
  locale,
  notices,
}: {
  activity: Activity;
  locale: Locale;
  notices: ActivityAnnouncement[];
}) {
  const [t, activities] = await Promise.all([
    getTranslations({ locale, namespace: 'jiyouyingVi' }),
    getTranslations({ locale, namespace: 'activities' }),
  ]);
  const { address } = getEventFacts(activity.slug, locale);
  const viewerLabels = { openOriginal: t('openOriginal'), close: t('close') };
  const start = parseActivityDate(activity.date);
  const startTime = Number.isNaN(start.getTime()) ? null : (
    <time dateTime={activity.date}>
      {new Intl.DateTimeFormat(locale, {
        timeZone: ACTIVITY_TIME_ZONE,
        dateStyle: 'long',
        timeStyle: /\d{2}:\d{2}/.test(activity.date) ? 'short' : undefined,
      }).format(start)}
    </time>
  );
  const sections = [
    ['story', t('story')],
    ['program', t('program')],
    ['tickets', t('tickets')],
    ['artwork', t('artwork')],
  ];
  if (notices.length) sections.push([announcementSectionId, activities('announcements')]);

  return (
    <article className={styles.page}>
      <header className={styles.stage}>
        <picture className={styles.stageArt}>
          <source media="(max-width: 700px)" srcSet={assets + '/stage-small.webp'} />
          <Image
            src={assets + '/stage.webp'}
            alt=""
            width={1920}
            height={1104}
            loading="eager"
            fetchPriority="high"
            unoptimized
          />
        </picture>
        <div className={styles.stageCopy}>
          <p className={styles.edition}>{t('edition')}</p>
          <h1 className={styles.eventTitle}>
            {locale === 'zh' ? (
              <>
                <span className="visually-hidden">{activity.title}</span>
                <Image
                  src={assets + '/wordmark.png'}
                  alt=""
                  width={1101}
                  height={162}
                  loading="eager"
                  unoptimized
                />
              </>
            ) : (
              activity.title
            )}
          </h1>
          <p className={styles.quote}>
            {t('verse1')}
            <br />
            {t('verse2')}
          </p>
          <div className={styles.event}>
            {startTime}
            <p>{t('venue')}</p>
          </div>
          <div className={styles.stageQuickLinks} lang={locale}>
            <a href="#program" className={styles.stagePrimaryLink}>
              {t('jumpProgram')}
            </a>
            <a href="#tickets" className={styles.stageSecondaryLink}>
              {t('jumpTickets')}
            </a>
          </div>
        </div>
      </header>

      <div className={styles.chapterNavWrap}>
        <nav className={styles.chapterNav} aria-label={activity.title}>
          {sections.map(([id, label]) => (
            <a href={'#' + id} key={id}>
              {label}
            </a>
          ))}
        </nav>
      </div>

      <div className={styles.content}>
        <section id="story" className={styles.story} aria-labelledby="vi-story-heading">
          <div className={styles.storyTitle}>
            <p className={styles.storyEyebrow}>{t('storySubtitle')}</p>
            <h2 id="vi-story-heading">{t('theme')}</h2>
          </div>
          <div className={styles.storyText}>
            <div
              lang={activity.contentLocale}
              dangerouslySetInnerHTML={{ __html: activity.contentHtml }}
            />
            {locale !== 'zh' && (
              <a
                className="original-link"
                href={getPathname({ locale: 'zh', href: '/activities/jiyouying-vi' }) + '#story'}
              >
                {editorial[locale].original} · <span lang="zh">{activity.originalTitle}</span>
              </a>
            )}
          </div>
        </section>

        <section id="program" className={styles.program} aria-labelledby="vi-program-heading">
          <h2 id="vi-program-heading" className={styles.sectionHeading}>
            {t('program')}
          </h2>
          <ol className={styles.setlist} role="list">
            {program.map(([name, detail], index) => (
              <li key={index}>
                <span className={styles.setlistName}>{t(`setlist.${name}`)}</span>
                {detail ? (
                  <span className={styles.setlistDetail}>{t(`setlist.${detail}`)}</span>
                ) : null}
              </li>
            ))}
          </ol>
          <div className={styles.infographic}>
            <ArtworkViewer
              {...viewerLabels}
              title={t('infographic')}
              thumbnail={assets + '/infographic-cover.webp'}
              thumbnailWidth={770}
              thumbnailHeight={1200}
              original={assets + '/infographic.webp'}
              originalWidth={1800}
              originalHeight={6120}
              sizes="(max-width: 619px) calc(100vw - 40px), (max-width: 899px) 240px, 320px"
              treatment={styles.infographicThumb}
            />
          </div>
        </section>

        <section id="tickets" className={styles.chapter} aria-labelledby="vi-tickets-heading">
          <h2 id="vi-tickets-heading" className={styles.sectionHeading}>
            {t('tickets')}
          </h2>
          <div className={styles.ticketCard}>
            <div className={styles.ticketMain}>
              <p className={styles.ticketBadge}>{t('ticketBadge')}</p>
              <h3 className={styles.ticketTitle}>
                {t('ticketTitle', { event: activity.title, theme: t('theme') })}
              </h3>
              <dl className={styles.ticketMeta}>
                {startTime && (
                  <div>
                    <dt>{t('timeLabel')}</dt>
                    <dd>{startTime}</dd>
                  </div>
                )}
                <div>
                  <dt>{t('venueLabel')}</dt>
                  <dd>{t('venue')}</dd>
                </div>
                {address && (
                  <div>
                    <dt>
                      {address.kind === 'campus'
                        ? editorial[locale].campusAddress
                        : editorial[locale].streetAddress}
                    </dt>
                    <dd>
                      <a href={address.source}>{address.streetAddress}</a>
                    </dd>
                  </div>
                )}
                <div>
                  <dt>{t('organizerLabel')}</dt>
                  <dd>{t('organizer')}</dd>
                </div>
              </dl>
              <p className={styles.ticketDesc}>{t('ticketDesc')}</p>
            </div>
            <div className={styles.ticketStub}>
              <span className={styles.ticketEditionMark} aria-hidden="true">
                {t('editionMark')}
              </span>
              <div className={styles.ticketActions}>
                <a
                  href={ticketSite}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.ticketPrimaryBtn}
                >
                  {t('openTickets')}
                </a>
                <a
                  href={ticketSite + '/verify'}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.ticketSecondaryBtn}
                >
                  {t('verify')}
                </a>
              </div>
            </div>
          </div>

          <details className={styles.ticketEmbed}>
            <summary>{t('ticketEmbedToggle')}</summary>
            <p className={styles.ticketEmbedHint}>{t('ticketEmbedHint')}</p>
            <iframe
              className={styles.ticketFrame}
              src={ticketSite + '/embed/vi'}
              title={t('ticketPreview')}
              loading="lazy"
              referrerPolicy="no-referrer"
              sandbox=""
            />
          </details>
        </section>

        <section id="artwork" className={styles.chapter} aria-labelledby="vi-artwork-heading">
          <h2 id="vi-artwork-heading" className={styles.sectionHeading}>
            {t('artwork')}
          </h2>
          <div className={styles.gallery}>
            <ArtworkViewer
              {...viewerLabels}
              title={t('poster')}
              thumbnail={assets + '/poster.webp'}
              thumbnailWidth={1000}
              thumbnailHeight={1500}
              original={assets + '/poster.webp'}
              originalWidth={1000}
              originalHeight={1500}
              sizes="(max-width: 619px) calc(100vw - 40px), 380px"
              treatment={styles.posterThumb}
            />
            <ArtworkViewer
              {...viewerLabels}
              title={t('postcard')}
              thumbnail={assets + '/postcard.webp'}
              thumbnailWidth={1440}
              thumbnailHeight={960}
              original={assets + '/postcard.webp'}
              originalWidth={1440}
              originalHeight={960}
              sizes="(max-width: 619px) calc(100vw - 40px), 420px"
              treatment={styles.postcardThumb}
            />
            <ArtworkViewer
              {...viewerLabels}
              title={t('badge')}
              thumbnail={assets + '/badge.webp'}
              thumbnailWidth={900}
              thumbnailHeight={904}
              original={assets + '/badge.webp'}
              originalWidth={900}
              originalHeight={904}
              sizes="(max-width: 619px) 220px, 250px"
              treatment={styles.badgeThumb}
            />
          </div>
          <p className={styles.caption}>{t('posterNote')}</p>
        </section>

        <ActivityAnnouncements
          notices={notices}
          locale={locale}
          title={activities('announcements')}
        />

        <footer className={styles.footer}>
          <span>{t('credit', { organizer: t('organizer') })}</span>
          <Link href="/activities">{activities('backToList')}</Link>
        </footer>
      </div>
    </article>
  );
}
