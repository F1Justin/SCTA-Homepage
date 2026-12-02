import Image from 'next/image';
import { getPathname } from '@/i18n/navigation';
import { formatActivityDate, parseActivityDate, ACTIVITY_TIME_ZONE } from '@/i18n/activity-date';
import { getEventFacts } from '@/lib/event-facts';
import type { Locale } from '@/i18n/routing';
import type { ActivitySummary } from '@/types/content';

export function eventPath(slug: string) {
  return '/activities/' + encodeURIComponent(slug);
}
const monthAndDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: ACTIVITY_TIME_ZONE });
const calendar = new Intl.DateTimeFormat('sv-SE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: ACTIVITY_TIME_ZONE,
});
export function dayKey(date: Date) { return calendar.format(date); }

export function EventRows({
  events,
  locale,
  large = false,
}: {
  events: ActivitySummary[];
  locale: Locale;
  large?: boolean;
}) {
  const weekdayFormat = new Intl.DateTimeFormat(locale, {weekday: 'short', timeZone: ACTIVITY_TIME_ZONE});
  const currentYear = large ? dayKey(new Date()).slice(0,4) : '';
  return (
    <ul className={'event-rows' + (large ? ' programme-rows' : '')}>
      {events.map((event) => {
        const facts = getEventFacts(event.slug, locale);
        const d = parseActivityDate(event.date);
        const dateKey = dayKey(d);
        const weekday = weekdayFormat.format(d);
        const shortDate = locale === 'en' ? monthAndDay.format(d) : dateKey.slice(5).replace('-', '.');
        return (
          <li key={event.slug}>
            <a className="event-row" href={getPathname({ locale, href: eventPath(event.slug) })}>
              <time dateTime={event.date} aria-label={formatActivityDate(event.date, locale)}>
                <span>{shortDate}</span>
                {large && <small>{dateKey.slice(0,4)!==currentYear && dateKey.slice(0,4)+' · '}{weekday}</small>}
              </time>
              {event.poster ? (
                <Image
                  unoptimized
                  className="event-thumb"
                  src={
                    event.poster.src.startsWith('/')
                      ? '/prints/' + encodeURIComponent(event.slug) + '.webp'
                      : event.poster.src
                  }
                  width="88"
                  height="72"
                  alt=""
                  loading="lazy"
                />
              ) : (
                <span className="event-thumb blank-thumb" aria-hidden="true" />
              )}
              <div className="event-name">
                <strong lang={event.contentLocale}>{event.title}</strong>
                {facts.venue && <span>{facts.venue}</span>}
              </div>
              {event.category && <span className="event-kind">{event.category.label}</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
