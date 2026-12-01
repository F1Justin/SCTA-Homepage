import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { Activity } from '@/types/content';
import type { ActivityAnnouncement } from '@/lib/activity-announcements';
import ActivityAnnouncements, { announcementSectionId } from '@/components/ActivityAnnouncements';
import ArtworkViewer from './ArtworkViewer';
import styles from './jiyouying-vi.module.css';

const assets = '/content/activities/jiyouying-vi';
const ticketSite = 'https://ticket.f1justin.com';

const program: ReadonlyArray<readonly [name: string, detail?: string]> = [
  ['入场'],
  ['乐器演奏', '管乐合奏'],
  ['开场白'],
  ['知识答题'],
  ['互动抽奖'],
  ['演唱', '「scream out!」'],
  ['STG 接力'],
  ['吉他弹唱', '「染红的恋之花」'],
  ['DJ 表演', '曲目串烧'],
  ['FTG 比赛', '非想天则团体赛'],
  ['音游表演', '弹幕神乐与 Muse Dash 展示（各两首）'],
  ['大合照'],
  ['Fumo 赛车'],
  ['互动抽奖'],
  ['演唱', '「マジカル・ワード」「Dreaming」'],
  ['自由舞台与散场'],
];

export default async function JiyouyingVi({
  activity, locale, notices,
}: {
  activity: Activity;
  locale: Locale;
  notices: ActivityAnnouncement[];
}) {
  const [t, activities] = await Promise.all([
    getTranslations({ locale, namespace: 'jiyouyingVi' }),
    getTranslations({ locale, namespace: 'activities' }),
  ]);
  const viewerLabels = { openOriginal: t('openOriginal'), close: t('close') };
  const sections = [
    ['story', t('story')],
    ['program', t('program')],
    ['tickets', t('tickets')],
    ['artwork', t('artwork')],
  ];
  if (notices.length) sections.push([announcementSectionId, activities('announcements')]);

  return (
    <article className={styles.page}>
      <header className={styles.stage} lang="zh">
        <picture className={styles.stageArt}>
          <source media="(max-width: 700px)" srcSet={assets + '/stage-small.webp'} />
          <Image src={assets + '/stage.webp'} alt="" width={1920} height={1104} loading="eager" fetchPriority="high" unoptimized />
        </picture>
        <div className={styles.stageCopy}>
          <p className={styles.edition}>同济大学第六届东方例会</p>
          <h1>
            <Image src={assets + '/wordmark.png'} alt={activity.title} width={1101} height={162} loading="eager" unoptimized />
          </h1>
          <p className={styles.quote}>喜怒哀惧爱恶欲，<br />谁持彩练当空舞？</p>
          <div className={styles.event}>
            <time dateTime={activity.date}>2026.11.28 <span>13:00</span></time>
            <p>同济大学四平路校区 · 南楼 101 大教室</p>
          </div>
          <div className={styles.stageQuickLinks} lang={locale}>
            <a href="#program" className={styles.stagePrimaryLink}>{t('jumpProgram')}</a>
            <a href="#tickets" className={styles.stageSecondaryLink}>{t('jumpTickets')}</a>
          </div>
        </div>
      </header>

      <div className={styles.chapterNavWrap}>
        <nav className={styles.chapterNav} aria-label={activity.title}>
          {sections.map(([id, label]) => <a href={'#' + id} key={id}>{label}</a>)}
        </nav>
      </div>

      <div className={styles.content}>
        <section id="story" className={styles.story} aria-labelledby="vi-story-heading">
          <div className={styles.storyTitle}>
            <p className={styles.storyEyebrow}>{t('storySubtitle')}</p>
            <h2 id="vi-story-heading" lang="zh">心绮楼</h2>
          </div>
          <div lang="zh" className={styles.storyText} dangerouslySetInnerHTML={{ __html: activity.contentHtml }} />
        </section>

        <section id="program" className={styles.program} aria-labelledby="vi-program-heading">
          <h2 id="vi-program-heading" className={styles.sectionHeading}>{t('program')}</h2>
          <ol className={styles.setlist} lang="zh" role="list">
            {program.map(([name, detail], index) => (
              <li key={index}>
                <span className={styles.setlistName}>{name}</span>
                {detail ? <span className={styles.setlistDetail}>{detail}</span> : null}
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
          <h2 id="vi-tickets-heading" className={styles.sectionHeading}>{t('tickets')}</h2>
          <div className={styles.ticketCard}>
            <div className={styles.ticketMain}>
              <p className={styles.ticketBadge}>{t('ticketBadge')}</p>
              <h3 className={styles.ticketTitle} lang="zh">东方济悠樱 VI · 心绮楼</h3>
              <dl className={styles.ticketMeta} lang="zh">
                <div>
                  <dt>时间</dt>
                  <dd>2026.11.28 13:00</dd>
                </div>
                <div>
                  <dt>地点</dt>
                  <dd>同济大学四平路校区 · 南楼 101 大教室</dd>
                </div>
                <div>
                  <dt>主催</dt>
                  <dd>同济大学万有引力社 · 东方同好会</dd>
                </div>
              </dl>
              <p className={styles.ticketDesc}>{t('ticketDesc')}</p>
            </div>
            <div className={styles.ticketStub}>
              <span className={styles.ticketEditionMark} aria-hidden="true">VI</span>
              <div className={styles.ticketActions}>
                <a href={ticketSite} target="_blank" rel="noreferrer" className={styles.ticketPrimaryBtn}>
                  {t('openTickets')}
                </a>
                <a href={ticketSite + '/verify'} target="_blank" rel="noreferrer" className={styles.ticketSecondaryBtn}>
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
          <h2 id="vi-artwork-heading" className={styles.sectionHeading}>{t('artwork')}</h2>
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

        <ActivityAnnouncements notices={notices} locale={locale} title={activities('announcements')} />

        <footer className={styles.footer}>
          <span lang="zh">主催　同济大学万有引力社 · 东方同好会</span>
          <Link href="/activities">{activities('backToList')}</Link>
        </footer>
      </div>
    </article>
  );
}
