import catalog from '../../content/event-facts.json';
import type { Locale } from '@/i18n/routing';

type LocalizedText = Record<Locale, string>;

interface AddressRecord {
  kind: string;
  placeName: LocalizedText;
  streetAddress: LocalizedText;
  source: string;
}

export interface EventAddress {
  id: string;
  kind: 'venue' | 'campus';
  placeName: string;
  streetAddress: string;
  addressLocality: string;
  addressCountry: 'CN';
  source: string;
}

interface EventRecord {
  seriesId?: string;
  posterNames?: string[];
  addressId?: string;
  memberIds?: string[];
  venue?: LocalizedText;
  summary?: LocalizedText;
  startDate?: string;
  endDate?: string;
  doorTime?: string;
  previousStartDate?: string;
  organizers?: LocalizedText[];
  note?: LocalizedText;
  participation?: { href: string; label: LocalizedText };
  sources: string[];
}

export interface EventFacts {
  seriesId?: string;
  series?: string;
  posterNames?: string[];
  memberIds: string[];
  venue?: string;
  address?: EventAddress;
  summary?: string;
  startDate?: string;
  endDate?: string;
  doorTime?: string;
  previousStartDate?: string;
  revisedOn?: string;
  organizers?: string[];
  note?: string;
  participation?: { href: string; label: string };
  sources: string[];
}

const events: Record<string, EventRecord> = catalog.events;
const series: Record<string, LocalizedText> = catalog.series;
const addresses: Record<string, AddressRecord> = catalog.addresses;
const cityNames: LocalizedText = {zh: '上海市', en: 'Shanghai', ja: '上海市'};
const publicationDates: Partial<Record<string, string>> = catalog.publicationDates;

// The article remains usable while editors add corroborated facts for a new event.
export function getEventFacts(slug: string, locale: Locale): EventFacts {
  const record = Object.hasOwn(events, slug) ? events[slug] : undefined;
  if (!record) return { memberIds: [], sources: [] };
  const address = record.addressId ? addresses[record.addressId] : undefined;
  return {
    seriesId: record.seriesId,
    series: record.seriesId && series[record.seriesId]?.[locale],
    posterNames: record.posterNames,
    memberIds: record.memberIds ?? [],
    venue: record.venue?.[locale],
    address: address && (address.kind === 'venue' || address.kind === 'campus') ? {
      id: record.addressId!,
      kind: address.kind,
      placeName: address.placeName[locale],
      streetAddress: address.streetAddress[locale],
      addressLocality: cityNames[locale],
      addressCountry: 'CN',
      source: address.source,
    } : undefined,
    summary: record.summary?.[locale],
    startDate: record.startDate,
    endDate: record.endDate,
    doorTime: record.doorTime,
    previousStartDate: record.previousStartDate,
    revisedOn: publicationDates[slug],
    organizers: record.organizers?.map(name => name[locale]),
    note: record.note?.[locale],
    participation: record.participation && { href: record.participation.href, label: record.participation.label[locale] },
    sources: record.sources,
  };
}
