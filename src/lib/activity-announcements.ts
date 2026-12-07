import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseActivityDate } from '@/i18n/activity-date';
import { routing, type Locale } from '@/i18n/routing';

interface NoticeSource {
  date: string;
  title: string;
  body: string[];
  links?: { href: string; label: string }[];
  images?: {
    src: string;
    originalSrc?: string;
    width: number;
    height: number;
    alt: string;
  }[];
}

export interface ActivityAnnouncement extends NoticeSource {
  contentLocale: Locale;
  original?: NoticeSource;
}

type NoticeTranslation = Pick<NoticeSource, 'title' | 'body'> & {
  links?: string[];
  images?: string[];
};

async function readIfPresent<T>(file: string): Promise<T | undefined> {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

function covers(source: unknown[] = [], labels: string[] = []) {
  return Array.isArray(labels) && labels.length === source.length
    && labels.every(value => typeof value === 'string' && value.trim());
}

export async function getActivityAnnouncements(slug: string, locale: Locale): Promise<ActivityAnnouncement[]> {
  const directory = path.join(process.cwd(), 'content/activity-announcements');
  const filename = path.basename(slug) + '.json';
  const notices = await readIfPresent<NoticeSource[]>(path.join(directory, filename));
  if (!notices?.length) return [];

  const translations = locale !== routing.defaultLocale
    ? await readIfPresent<Record<string, NoticeTranslation>>(path.join(directory, locale, filename))
    : undefined;
  notices.sort((a, b) => parseActivityDate(b.date).getTime() - parseActivityDate(a.date).getTime());
  return notices.map(original => {
    const copy = translations?.[original.date];
    if (!copy || typeof copy.title !== 'string' || !copy.title.trim()
      || !covers(original.body, copy.body) || !covers(original.links, copy.links) || !covers(original.images, copy.images)) {
      return { ...original, contentLocale: routing.defaultLocale };
    }
    return {
      ...original, original, contentLocale: locale,
      title: copy.title,
      body: copy.body,
      links: original.links?.map((link, i) => ({ ...link, label: copy.links![i] })),
      images: original.images?.map((image, i) => ({ ...image, alt: copy.images![i] })),
    };
  });
}
