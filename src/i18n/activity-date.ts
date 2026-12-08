import type { Locale } from './routing';
import { parseShanghaiDate } from '@/lib/activity-source.mjs';

export const ACTIVITY_TIME_ZONE = 'Asia/Shanghai';

const dateLocales: Record<Locale, string> = { zh: 'zh-CN', en: 'en-US', ja: 'ja-JP' };
const dateFormatters = new Map<Locale, Intl.DateTimeFormat>();

export const parseActivityDate = parseShanghaiDate;
const localDay = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: ACTIVITY_TIME_ZONE,
});

export function dayKey(date: Date) {
  return localDay.format(date);
}

export function isCurrentActivity(startDate: string, endDate: string | undefined, now: Date) {
  if (endDate && endDate.length > 10) return parseActivityDate(endDate).getTime() >= now.getTime();
  return dayKey(parseActivityDate(endDate ?? startDate)) >= dayKey(now);
}

export function formatActivityDate(value: string, locale: Locale) {
  const date = parseActivityDate(value);
  if (Number.isNaN(date.getTime())) return '';
  let formatter = dateFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(dateLocales[locale], {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: ACTIVITY_TIME_ZONE,
    });
    dateFormatters.set(locale, formatter);
  }
  return formatter.format(date);
}
