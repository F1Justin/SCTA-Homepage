import { editorial, bilibili } from '@/i18n/editorial';
import { SITE_URL, siteUrl } from '@/i18n/metadata';
import { routing, type Locale } from '@/i18n/routing';
import type { School } from '@/data/schools';
import type { ActivitySummary } from '@/types/content';
import type { EventFacts } from './event-facts';

export const organizationId = SITE_URL + '/#organization';
export const websiteId = SITE_URL + '/#website';
export const eventPath = (slug: string) => '/activities/' + encodeURIComponent(slug);
export const eventId = (slug: string) => siteUrl('zh', eventPath(slug)) + '#event';
export const schoolId = (id: string) => siteUrl('zh', '/schools/' + id) + '#school';
const seriesId = (id: string) => SITE_URL + '/activities#series-' + id;
const officialNames = routing.locales.map(locale => editorial[locale].rights);
const formerEnglishName = 'Shanghai Collegiate Touhou Alliance';

export function organization(locale: Locale) {
  const name = editorial[locale].rights;
  return {
    '@type': 'Organization',
    '@id': organizationId,
    name,
    alternateName: ['SCTA', ...officialNames.filter(value => value !== name), formerEnglishName],
    url: siteUrl('zh', '/'),
    foundingDate: '2023-11',
    logo: {
      '@type': 'ImageObject',
      contentUrl: SITE_URL + '/icons/icon-512x512.png',
      width: 512,
      height: 512,
    },
    sameAs: [bilibili],
  };
}

export function schoolEntity(school: School, locale: Locale) {
  return {
    '@type': school.kind === 'joint' ? 'Thing' : 'CollegeOrUniversity',
    '@id': schoolId(school.id),
    name: school.name,
    alternateName: school.name === school.originalName ? undefined : school.originalName,
    url: siteUrl(locale, '/schools/' + school.id),
  };
}

export function eventEntity(
  activity: Pick<ActivitySummary, 'slug' | 'title' | 'originalTitle' | 'date' | 'poster'>,
  facts: EventFacts,
  locale: Locale,
  description?: string,
) {
  const { slug, title, originalTitle, poster } = activity;
  const url = siteUrl(locale, eventPath(slug));
  const id = eventId(slug);
  const address = facts.address;
  const postal = address && {
    '@type': 'PostalAddress',
    streetAddress: address.streetAddress,
    addressLocality: address.addressLocality,
    addressCountry: address.addressCountry,
  };
  const addressEntityId = address && SITE_URL + '/activities#place-' + address.id;
  const location = facts.venue ? {
    '@type': 'Place',
    '@id': address?.kind === 'venue' ? addressEntityId : id + '-venue',
    name: facts.venue,
    address: address?.kind === 'venue' ? postal : undefined,
    containedInPlace: address?.kind === 'campus' ? {
      '@type': 'Place', '@id': addressEntityId, name: address.placeName, address: postal,
    } : undefined,
  } : undefined;
  const photo = poster ? new URL(poster.src, SITE_URL) : undefined;
  const image = photo ? {
    '@type': 'ImageObject',
    '@id': photo.origin + photo.pathname + '#image',
    contentUrl: photo.href,
    width: poster!.width,
    height: poster!.height,
  } : undefined;
  const otherNames = Array.from(new Set([originalTitle, ...(facts.posterNames ?? [])])).filter(name => name !== title);
  return {
    '@type': 'Event',
    '@id': id,
    url,
    name: title,
    alternateName: otherNames.length ? otherNames : undefined,
    description,
    startDate: activity.date,
    endDate: facts.endDate,
    doorTime: facts.doorTime,
    ...(facts.previousStartDate && {
      eventStatus: 'https://schema.org/EventRescheduled',
      previousStartDate: facts.previousStartDate,
    }),
    image,
    location,
    superEvent: facts.seriesId && facts.series ? {
      '@type': 'EventSeries', '@id': seriesId(facts.seriesId), name: facts.series,
    } : undefined,
    organizer: facts.organizers?.map((name) => ({
      '@type': 'Organization',
      '@id': officialNames.includes(name) || name === formerEnglishName ? organizationId : undefined,
      name,
    })),
  };
}
