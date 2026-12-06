export type PosterProminence = 'featured' | 'normal';

export interface PosterLayoutInput {
  slug: string;
  width: number;
  height: number;
  prominence?: PosterProminence;
}

export interface PosterLayoutCard {
  slug: string;
  cardW: number;
  widthPct: number;
}

export interface PosterLayoutRow {
  aligned: 'justify' | 'space' | 'left' | 'center';
  gap: number;
  gapPct?: number;
  scale: number;
  cards: PosterLayoutCard[];
}

export interface PosterLayoutResult {
  profile: 'desktop' | 'narrow' | 'tablet' | 'mobile';
  canonicalW: number;
  rows: PosterLayoutRow[];
}

export interface PrecomputedPosterLayouts {
  generatedFromCount: number;
  slugOrder: string[];
  profiles: {
    desktop: PosterLayoutResult;
    narrow: PosterLayoutResult;
    tablet: PosterLayoutResult;
  };
}

export const CHROME_X: number;
export function posterAspectRatio(item: PosterLayoutInput): number;
export function posterProminenceWeight(item: PosterLayoutInput): number;
export function cardTiltDeg(slug: string, index?: number): number;
export function pickProfileKey(wallW: number): 'desktop' | 'narrow' | 'tablet' | 'mobile';
export function solvePosterWallLayout(
  items: PosterLayoutInput[],
  wallW?: number,
): PosterLayoutResult;
