import type { Locale } from '@/i18n/routing';
import type { School } from '@/data/schools';
import type { PosterProminence } from '@/lib/poster-layout';

export interface HomeActivity {
  slug: string;
  title: string;
  contentLocale: Locale;
  date: string;
  year: string;
  categoryKey: 'gathering' | 'live' | 'only' | 'club';
  categoryLabel: string;
  prominence: PosterProminence;
  venue: string;
  schools: string[];
  schoolIds: string[];
  hostLabel: string;
  summary: string;
  searchText: string;
  posterSrc: string | null;
  width: number;
  height: number;
  upcoming: boolean;
  href: string;
}

export interface HomeSchool extends School {
  href: string;
}
