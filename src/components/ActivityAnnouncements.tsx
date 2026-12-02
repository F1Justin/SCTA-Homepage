import Image from 'next/image';
import { formatActivityDate } from '@/i18n/activity-date';
import type { Locale } from '@/i18n/routing';
import { getPathname } from '@/i18n/navigation';
import { editorial } from '@/i18n/editorial';
import type { ActivityAnnouncement } from '@/lib/activity-announcements';
import styles from './activity-announcements.module.css';
export const announcementSectionId = 'activity-announcements';
export default function ActivityAnnouncements({
  notices,
  locale,
  title,
  slug = 'jiyouying-vi',
}: {
  notices: ActivityAnnouncement[];
  locale: Locale;
  title: string;
  slug?: string;
}) {
  if (!notices.length) return null;
  return (
    <section
      className={styles.section}
      id={announcementSectionId}
      aria-labelledby="activity-announcements-heading"
    >
      <div className={styles.header}>
        <h2 id="activity-announcements-heading">{title}</h2>
        <span className={styles.count}>{notices.length}</span>
      </div>
      <div className={styles.notices}>
        {notices.map((n, i) => {
          const id = 'notice-' + n.date;
          const permalink = {
            zh: '这则公告的链接',
            en: 'Link to this notice',
            ja: 'このお知らせのリンク',
          }[locale];
          return (
            <details className={styles.notice} key={id} open={i === 0}>
              <summary>
                <time dateTime={n.date}>{formatActivityDate(n.date, locale)}</time>
                <span className={styles.noticeTitle} lang={n.contentLocale}>
                  {n.title}
                </span>
                <span className={styles.plus} aria-hidden="true" />
              </summary>
              <div className={styles.body} lang={n.contentLocale} id={id}>
                {n.body.map((p, index) => (
                  <p key={index}>{p}</p>
                ))}
                {n.links?.length ? (
                  <ul className={styles.links}>
                    {n.links.map((link, index) => (
                      <li key={index}>
                        <a href={link.href}>{link.label}</a>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {n.images?.length ? (
                  <div className={styles.images}>
                    {n.images.map((art, index) => (
                      <a
                        key={index}
                        href={art.originalSrc ?? art.src}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Image
                          src={art.src}
                          width={art.width}
                          height={art.height}
                          alt={art.alt}
                          unoptimized
                        />
                      </a>
                    ))}
                  </div>
                ) : null}
                <div className="notice-links">
                  <a href={'#' + id} aria-label={permalink + ' · ' + n.title}>
                    {permalink}
                  </a>
                  {locale !== 'zh' && (
                    <a
                      lang={locale}
                      href={
                        getPathname({
                          locale: 'zh',
                          href: '/activities/' + encodeURIComponent(slug),
                        }) +
                        '#' +
                        id
                      }
                    >
                      {editorial[locale].original}
                    </a>
                  )}
                </div>
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
