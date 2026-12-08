import type { PosterProminence } from './poster-layout';

export function activitySourceDate(document: { data: Record<string, unknown>; matter: string }, verifiedStart?: string): string;
export function parseShanghaiDate(value: string): Date;
export function isMingzhuyan(seriesId: string | undefined, title: string): boolean;
export function posterProminence(value: unknown, seriesId: string | undefined, title: string): PosterProminence;
