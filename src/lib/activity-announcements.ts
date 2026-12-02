import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseActivityDate } from '@/i18n/activity-date';

export interface ActivityAnnouncement {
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

export async function getActivityAnnouncements(slug: string): Promise<ActivityAnnouncement[]> {
  const file = path.join(process.cwd(), 'content/activity-announcements', path.basename(slug) + '.json');

  try {
    const notices = JSON.parse(await readFile(file, 'utf8')) as ActivityAnnouncement[];
    return notices.sort((a, b) => parseActivityDate(b.date).getTime() - parseActivityDate(a.date).getTime());
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}
