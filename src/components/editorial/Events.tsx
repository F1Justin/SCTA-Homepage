import Image from 'next/image';
import { getPathname } from '@/i18n/navigation';
import { formatActivityDate, parseActivityDate, ACTIVITY_TIME_ZONE } from '@/i18n/activity-date';
import { getEventFacts } from '@/lib/event-facts';
import { homeCopy } from '@/components/home/copy';
import type { Locale } from '@/i18n/routing';
import type { ActivitySummary } from '@/types/content';

export function eventPath(slug: string) {
  return '/activities/' + encodeURIComponent(slug);
}

const calendar = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: ACTIVITY_TIME_ZONE,
});

export function dayKey(date: Date) {
  return calendar.format(date);
}

export function EventRows({
  events,
  locale,
  large = false,
}: {
  events: ActivitySummary[];
  locale: Locale;
  large?: boolean;
}) {
  const c = homeCopy[locale];
  return (
    <ul className={'scta-event-rows' + (large ? ' is-large' : '')}>
      {events.map((event) => {
        const facts = getEventFacts(event.slug, locale);
        const d = parseActivityDate(event.date);
        const dateKey = dayKey(d);
        const isMingzhu = facts.seriesId === 'mingzhuyan' || /明珠宴/.test(event.originalTitle);
        const catKey = isMingzhu
          ? 'only'
          : event.category?.id === 'tho'
            ? 'only'
            : event.category?.id === 'live'
              ? 'live'
              : event.category?.id === 'club'
                ? 'club'
                : 'gathering';
        const catLabel = c.cats[catKey];
        const catCls =
          catKey === 'only'
            ? 'cat-only'
            : catKey === 'live'
              ? 'cat-live'
              : catKey === 'club'
                ? 'cat-club'
                : '';

        return (
          <li key={event.slug}>
            <a
              className="scta-event-row"
              href={getPathname({ locale, href: eventPath(event.slug) })}
            >
              <time
                className="scta-event-date"
                dateTime={event.date}
                aria-label={formatActivityDate(event.date, locale)}
              >
                {dateKey.replace(/-/g, '.')}
              </time>
              <div className="scta-event-thumb-mat">
                {event.poster ? (
                  <Image
                    unoptimized
                    className="scta-event-thumb"
                    src={
                      event.poster.src.startsWith('/')
                        ? '/prints/' + encodeURIComponent(event.slug) + '.webp'
                        : event.poster.src
                    }
                    width={event.poster.width}
                    height={event.poster.height}
                    alt=""
                    loading="lazy"
                  />
                ) : (
                  <span className="scta-event-thumb-blank">{c.textRecord}</span>
                )}
              </div>
              <div className="scta-event-info">
                <strong lang={event.contentLocale}>{event.title}</strong>
                {facts.venue && <span>{facts.venue}</span>}
              </div>
              <span className={`idx-cat ${catCls}`}>{catLabel}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
