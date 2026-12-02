import Image from 'next/image';
import { formatActivityDate } from '@/i18n/activity-date';
import type { Locale } from '@/i18n/routing';
import type { ActivityAnnouncement } from '@/lib/activity-announcements';
import styles from './activity-announcements.module.css';

export const announcementSectionId = 'activity-announcements';

export default function ActivityAnnouncements({
  notices,
  locale,
  title,
}: {
  notices: ActivityAnnouncement[];
  locale: Locale;
  title: string;
}) {
  if (!notices.length) return null;

  return (
    <section className={styles.section} id={announcementSectionId} aria-labelledby="activity-announcements-heading">
      <div className={styles.header}>
        <h2 id="activity-announcements-heading">{title}</h2>
        <span className={styles.count}>{notices.length}</span>
      </div>
      <div className={styles.notices}>
        {notices.map((notice, index) => (
          <details className={styles.notice} key={notice.date + notice.title} open={index === 0}>
            <summary>
              <time dateTime={notice.date}>{formatActivityDate(notice.date, locale)}</time>
              <span lang="zh" className={styles.noticeTitle}>{notice.title}</span>
              <span className={styles.plus} aria-hidden="true" />
            </summary>
            <div className={styles.body} lang="zh">
              {notice.body.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
              {notice.links?.length ? (
                <ul className={styles.links}>
                  {notice.links.map((link) => <li key={link.href}><a href={link.href}>{link.label}</a></li>)}
                </ul>
              ) : null}
              {notice.images?.length ? (
                <div className={styles.images}>
                  {notice.images.map((art) => (
                    <a key={art.src} href={art.originalSrc ?? art.src} target="_blank" rel="noreferrer">
                      <Image src={art.src} width={art.width} height={art.height} alt={art.alt} unoptimized />
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
