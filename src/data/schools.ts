import type { Locale } from '@/i18n/routing';
import directory from '../../content/schools/directory.json';
import zh from '../../content/schools/zh.json';
import en from '../../content/schools/en.json';
import ja from '../../content/schools/ja.json';

type GroupText = { name: string; description: string };
type SchoolText = { name: string; groups?: Record<string, GroupText> };
type SchoolCatalog = Record<string, SchoolText>;

export type SchoolGroupKind = 'campus' | 'event';

export interface SchoolGroup extends GroupText {
  number: string;
  contentLocale: Locale;
  kind: SchoolGroupKind;
}

export interface School {
  id: string;
  kind: 'school' | 'joint';
  name: string;
  originalName: string;
  contentLocale: Locale;
  logo: string;
  groups: SchoolGroup[];
}

const catalogs: Record<Locale, SchoolCatalog> = { zh, en, ja };
const entries: { id: string; logo: string; kind?: string; groups: { key: string; kind: string }[] }[] = directory;

export function getSchools(locale: Locale): School[] {
  return entries.map(({ id, logo, groups, kind }) => {
    const source = catalogs.zh[id];
    const copy = catalogs[locale][id];
    const nameLocale = copy?.name?.trim() ? locale : 'zh';
    return {
      id, logo: logo.split('/').map(encodeURIComponent).join('/'),
      kind: kind === 'joint' ? 'joint' : 'school',
      name: nameLocale === 'zh' ? source.name : copy.name, originalName: source.name,
      contentLocale: nameLocale,
      groups: groups.map(({ key, kind }) => {
        const number = /^\d+$/.test(key) ? key : '';
        const groupKind: SchoolGroupKind = kind === 'event' ? 'event' : 'campus';
        const group = copy?.groups?.[key];
        if (group?.name?.trim() && group.description?.trim()) return { number, ...group, contentLocale: locale, kind: groupKind };
        return { number, ...source.groups![key], contentLocale: 'zh' as const, kind: groupKind };
      }),
    };
  });
}
