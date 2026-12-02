import type { Locale } from '@/i18n/routing';
import directory from '../../content/schools/directory.json';
import zh from '../../content/schools/zh.json';
import en from '../../content/schools/en.json';
import ja from '../../content/schools/ja.json';

type GroupText = { name: string; description: string };
type SchoolText = { name: string; groups?: Record<string, GroupText> };
type SchoolCatalog = Record<string, SchoolText>;

export interface School {
  id: string;
  name: string;
  originalName: string;
  contentLocale: Locale;
  logo: string;
  groups: (GroupText & { number: string; contentLocale: Locale })[];
}

const catalogs: Record<Locale, SchoolCatalog> = { zh, en, ja };

export function getSchools(locale: Locale): School[] {
  return directory.map(({ id, logo, groups }) => {
    const source = catalogs.zh[id];
    const copy = catalogs[locale][id];
    const nameLocale = copy?.name?.trim() ? locale : 'zh';
    return {
      id, logo: logo.split('/').map(encodeURIComponent).join('/'),
      name: nameLocale === 'zh' ? source.name : copy.name, originalName: source.name,
      contentLocale: nameLocale,
      groups: groups.map(key => {
        const number = /^\d+$/.test(key) ? key : '';
        const group = copy?.groups?.[key];
        if (group?.name?.trim() && group.description?.trim()) return { number, ...group, contentLocale: locale };
        return { number, ...source.groups![key], contentLocale: 'zh' as const };
      }),
    };
  });
}
