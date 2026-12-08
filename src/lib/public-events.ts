import { getActivitySummaries } from './content';
import { getEventFacts } from './event-facts';
import { indexableDocumentPaths } from './document-paths';
import { editorial } from '@/i18n/editorial';
import { parseActivityDate } from '@/i18n/activity-date';
import { siteUrl } from '@/i18n/metadata';
import type { Locale } from '@/i18n/routing';
import { eventEntity, eventId, eventPath, organization, schoolId, websiteId } from './public-entities';

export const eventsJsonPath = '/events.json';
export const eventsCalendarPath = '/events.ics';

async function publicEvents(locale: Locale) {
  // This is an allowlist projection. Original prose and group/ticketing records are never serialized here.
  return (await getActivitySummaries(locale))
    .filter(activity => indexableDocumentPaths.includes('/activities/' + activity.slug))
    .map(activity => ({ activity, facts: getEventFacts(activity.slug, locale) }));
}

export async function eventsGraph(locale: Locale) {
  const list = await publicEvents(locale);
  const url = siteUrl(locale, eventsJsonPath);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      organization(locale),
      {
        '@type': 'ItemList',
        '@id': url + '#events',
        url,
        name: editorial[locale].archive,
        itemListElement: list.map(({ activity }, index) => ({
          '@type': 'ListItem', position: index + 1, item: { '@id': eventId(activity.slug) },
        })),
      },
      ...list.flatMap(({ activity, facts }) => [
        eventEntity(activity, facts, locale, facts.summary),
        {
          '@type': 'WebPage',
          '@id': siteUrl(locale, eventPath(activity.slug)) + '#webpage',
          url: siteUrl(locale, eventPath(activity.slug)),
          inLanguage: locale,
          isPartOf: { '@id': websiteId },
          mainEntity: { '@id': eventId(activity.slug) },
          mentions: facts.memberIds.map(id => ({ '@id': schoolId(id) })),
        },
      ]),
    ],
  };
}

function calendarText(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/\r\n|[\r\n]/g, '\\n').replace(/[;,]/g, '\\$&');
}

function calendarTimestamp(value: Date) {
  return value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function calendarDateLine(property: string, value: string) {
  if (value.length === 10) {
    const day = property === 'DTEND'
      ? new Date(Date.parse(value) + 86_400_000).toISOString().slice(0, 10)
      : value;
    return property + ';VALUE=DATE:' + day.replace(/-/g, '');
  }
  return property + ':' + calendarTimestamp(parseActivityDate(value));
}

function foldCalendarLine(line: string) {
  let result = '';
  let width = 0;
  for (const char of line) {
    const bytes = Buffer.byteLength(char);
    if (width + bytes > 75) {
      result += '\r\n ';
      width = 1;
    }
    result += char;
    width += bytes;
  }
  return result;
}

export async function eventsCalendar(locale: Locale, generatedAt: Date) {
  const list = await publicEvents(locale);
  const dtstamp = calendarTimestamp(generatedAt);
  const output = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SCTA//Public Event Archive//EN',
    'CALSCALE:GREGORIAN',
    'NAME:' + calendarText(editorial[locale].rights),
  ];
  for (const { activity, facts } of list) {
    output.push(
      'BEGIN:VEVENT',
      'UID:' + eventId(activity.slug),
      'DTSTAMP:' + dtstamp,
      calendarDateLine('DTSTART', activity.date),
      'SUMMARY:' + calendarText(activity.title),
      'URL:' + siteUrl(locale, eventPath(activity.slug)),
    );
    if (facts.endDate && (facts.endDate.length === 10) === (activity.date.length === 10)) {
      output.push(calendarDateLine('DTEND', facts.endDate));
    }
    if (facts.venue) output.push('LOCATION:' + calendarText(facts.venue));
    if (facts.summary) output.push('DESCRIPTION:' + calendarText(facts.summary));
    output.push('END:VEVENT');
  }
  output.push('END:VCALENDAR');
  return output.map(foldCalendarLine).join('\r\n') + '\r\n';
}
