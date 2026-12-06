import type { Locale } from '@/i18n/routing';
import type { School } from '@/data/schools';

export interface HomeActivity {
  slug: string;
  title: string;
  contentLocale: Locale;
  date: string;
  year: string;
  categoryKey: 'gathering' | 'live' | 'only' | 'club';
  categoryLabel: string;
  venue: string;
  schools: string[];
  schoolIds: string[];
  hostLabel: string;
  summary: string;
  posterSrc: string | null;
  width: number;
  height: number;
  upcoming: boolean;
  href: string;
}

export interface HomeSchool extends School {
  href: string;
}
