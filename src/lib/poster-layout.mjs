/**
 * Semantic-Area TeX (Knuth-Plass) Poster Wall Layout Engine.
 *
 * Core invariants (docs/design-invariants.md):
 *  1. Strict chronological order (left-to-right, top-to-bottom — zero reordering).
 *  2. Original aspect ratios preserved (zero cropping, natural heights).
 *  3. Area decoupled from aspect ratio: w* = sqrt(A0 * prominence * r).
 *     SCTA flagship events (featured) receive higher visual area weight;
 *     single-school landscape posters keep normal area weight (never inflated to flagship scale).
 *  4. Desktop rows hold at most 2-3 cards (never cramped 4-column strips).
 *  5. Elastic horizontal gaps (TeX glue) absorb slack; awkward pairs prefer intentional
 *     centered breathing room over grotesque stretching or crushing.
 */

export const CHROME_X = 34; // 2*2px border + 2*14px mat padding + 2*1px frame border

export const LAYOUT_PROFILES = {
  desktop: {
    wallW: 1160,
    baseArea: 152000,
    minInnerW: 288,
    maxInnerW: 730,
    naturalGap: 32,
    minGap: 22,
    maxGap: 76,
    maxPerRow: 3,
    minScale: 0.89,
    maxScale: 1.12,
  },
  narrow: {
    wallW: 960,
    baseArea: 108000,
    minInnerW: 240,
    maxInnerW: 600,
    naturalGap: 26,
    minGap: 18,
    maxGap: 64,
    maxPerRow: 3,
    minScale: 0.88,
    maxScale: 1.12,
  },
  tablet: {
    wallW: 720,
    baseArea: 112000,
    minInnerW: 235,
    maxInnerW: 580,
    naturalGap: 24,
    minGap: 16,
    maxGap: 56,
    maxPerRow: 2,
    minScale: 0.82,
    maxScale: 1.12,
  },
};

export function posterAspectRatio(item) {
  return item.width > 0 && item.height > 0 ? item.width / item.height : 0.8;
}

export function posterProminenceWeight(item) {
  const r = posterAspectRatio(item);
  if (item.prominence === 'featured') {
    return r >= 1.25 ? 2.15 : 1.22;
  }
  return 1.0;
}

/**
 * Deterministic subtle hand-pasted tilt in ±0.45deg .. ±1.10deg.
 * Alternates sign softly while varying magnitude by slug hash so SSR & client match 100%.
 */
export function cardTiltDeg(slug, index = 0) {
  let hash = 2166136261;
  for (let i = 0; i < slug.length; i++) {
    hash ^= slug.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const u = ((hash >>> 0) % 1000) / 1000; // 0..0.999
  const mag = 0.45 + u * 0.65; // 0.45..1.10 deg
  const sign = (index + (hash & 1)) % 2 === 0 ? -1 : 1;
  return Number((sign * mag).toFixed(2));
}

export function pickProfileKey(wallW) {
  if (wallW >= 980) return 'desktop';
  if (wallW >= 760) return 'narrow';
  if (wallW > 600) return 'tablet';
  return 'mobile';
}

export function solvePosterWallLayout(items, wallW = 1160) {
  if (!items.length) {
    return { profile: pickProfileKey(wallW), canonicalW: wallW, rows: [] };
  }
  const profileKey = pickProfileKey(wallW);
  if (profileKey === 'mobile') {
    return {
      profile: 'mobile',
      canonicalW: wallW,
      rows: items.map((it) => ({
        aligned: 'left',
        gap: 0,
        scale: 1,
        cards: [{ slug: it.slug, cardW: wallW, widthPct: 100 }],
      })),
    };
  }

  const opts = LAYOUT_PROFILES[profileKey];
  const W = opts.wallW;
  const {
    baseArea,
    minInnerW,
    maxInnerW,
    naturalGap,
    minGap,
    maxGap,
    maxPerRow,
    minScale,
    maxScale,
  } = opts;

  const boxes = items.map((it) => {
    const r = posterAspectRatio(it);
    const weight = posterProminenceWeight(it);
    const rawInner = Math.sqrt(baseArea * weight * r);
    const innerW = Math.max(minInnerW, Math.min(maxInnerW, rawInner));
    return {
      slug: it.slug,
      r,
      featured: it.prominence === 'featured',
      w: innerW + CHROME_X,
    };
  });

  const n = boxes.length;
  const dp = new Array(n + 1).fill(Infinity);
  const prev = new Array(n + 1).fill(0);
  const rowMeta = new Array(n + 1).fill(null);
  dp[0] = 0;

  for (let i = 1; i <= n; i++) {
    let sumW = 0;
    for (let j = i - 1; j >= 0; j--) {
      sumW += boxes[j].w;
      const cnt = i - j;
      if (cnt > maxPerRow) break;
      const isLast = i === n;
      const gaps = cnt - 1;
      let cost;
      let gap;
      let scale;
      let aligned = 'justify';

      if (cnt === 1) {
        if (isLast) {
          gap = naturalGap;
          scale = Math.min(1, W / boxes[j].w);
          aligned = 'left';
          cost = n >= 4 ? 32 : 2;
        } else if (boxes[j].featured && boxes[j].r >= 1.5) {
          gap = 0;
          scale = Math.min(1.2, W / boxes[j].w);
          aligned = 'center';
          cost = profileKey === 'tablet' ? 12 : 48;
        } else {
          // Guaranteed feasible fallback so arbitrary filtered subsets never fail
          gap = 0;
          scale = Math.min(1.05, W / boxes[j].w);
          aligned = 'center';
          cost = 240;
        }
      } else {
        const rawG = (W - sumW) / gaps;
        if (rawG >= minGap && rawG <= maxGap) {
          gap = rawG;
          scale = 1;
        } else if (rawG < minGap) {
          gap = minGap;
          scale = (W - gaps * minGap) / sumW;
          if (scale < minScale) continue;
        } else {
          if (isLast) {
            gap = naturalGap;
            scale = 1;
            aligned = 'left';
          } else {
            const neededScale = (W - gaps * maxGap) / sumW;
            if (neededScale <= maxScale) {
              gap = maxGap;
              scale = neededScale;
            } else {
              // Intentional editorial breathing space instead of grotesque stretching
              gap = Math.min(maxGap, Math.round(naturalGap * 1.65));
              scale = 1.04;
              aligned = 'space';
            }
          }
        }
        const glueBad = Math.pow(Math.abs(gap - naturalGap) / 28, 3) * 4;
        const scaleBad = Math.pow(Math.abs(scale - 1) * 10, 2) * 18;
        const breatheBad = aligned === 'space' ? 16 : 0;
        const slice = boxes.slice(j, i);
        const countPref =
          cnt === 2 && profileKey !== 'tablet' && !slice.some((b) => b.featured || b.r >= 1.25)
            ? 8
            : 0;
        cost = glueBad + scaleBad + breatheBad + countPref;
      }

      if (dp[j] + cost < dp[i]) {
        dp[i] = dp[j] + cost;
        prev[i] = j;
        rowMeta[i] = { gap, scale, aligned };
      }
    }
  }

  const rows = [];
  for (let i = n; i > 0; i = prev[i]) {
    const j = prev[i];
    const m = rowMeta[i];
    const slice = boxes.slice(j, i);
    const gapPx = Number(m.gap.toFixed(2));
    const cards = slice.map((b) => {
      const cardW = Number((b.w * m.scale).toFixed(2));
      return {
        slug: b.slug,
        cardW,
        widthPct: Number(((cardW / W) * 100).toFixed(4)),
      };
    });
    rows.unshift({
      aligned: m.aligned,
      gap: gapPx,
      gapPct: Number(((gapPx / W) * 100).toFixed(4)),
      scale: Number(m.scale.toFixed(3)),
      cards,
    });
  }

  return { profile: profileKey, canonicalW: W, rows };
}
