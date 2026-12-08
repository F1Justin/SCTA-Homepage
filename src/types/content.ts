import type { CategoryId } from '@/i18n/categories';
import type { Locale } from '@/i18n/routing';
import type { PosterProminence } from '@/lib/poster-layout';

export interface ContentCategory {
  id: CategoryId;
  label: string;
}

export interface ActivityPoster {
  src: string;
  width: number;
  height: number;
  unoptimized?: true;
}

export interface ActivitySummary {
  slug: string;
  title: string;
  originalTitle: string;
  contentLocale: Locale;
  date: string;
  prominence: PosterProminence;
  category: ContentCategory | null;
  poster: ActivityPoster | null;
  preview: string;
}

export interface Activity extends Omit<ActivitySummary, 'preview'> {
  contentHtml: string;
  description: string;
}

export interface BlueprintSummary {
  slug: string;
  title: string;
  originalTitle: string;
  contentLocale: Locale;
  category: ContentCategory[];
  summary: string;
  coverImage: string;
  durationPerRound?: string;
  participantsPerRound?: string;
}

export interface Blueprint extends BlueprintSummary {
  rounds?: string;
  participantCriteria?: string;
  hardwareRequirements?: string[];
  softwareRequirements?: string[];
  materialsNeeded?: string[];
  rewardSuggestion?: string;
  sections: {
    rules?: string;
    procedure?: string;
    tips?: string;
  };
}
