'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Locale } from '@/i18n/routing';
import type { HomeActivity } from './types';
import { homeCopy } from './copy';

interface PosterWallProps {
  locale: Locale;
  activities: HomeActivity[];
  schoolFilter: string;
  onClearSchoolFilter: () => void;
}

const INITIAL_ROWS = 3;
const INITIAL_MOBILE_SHOW = 6;
const CHROME_X = 35;

function itemRatio(a: HomeActivity) {
  return a.posterSrc && a.width && a.height ? a.width / a.height : 0.8;
}

function fmtYm(iso: string) {
  return iso.slice(0, 7).replace('-', '.');
}

function fmtDate(iso: string) {
  return iso.slice(0, 10).replace(/-/g, '.');
}

// Optimal Knuth-Plass line breaking: 100% strict chronological order (zero reordering!).
function packChronologicalRows(items: HomeActivity[], targetSum: number, maxPerRow: number) {
  const ratios = items.map(itemRatio);
  const n = ratios.length;
  if (!n) return [] as HomeActivity[][];
  const dp = new Array<number>(n + 1).fill(Infinity);
  const prev = new Array<number>(n + 1).fill(0);
  dp[0] = 0;
  for (let i = 1; i <= n; i++) {
    let sum = 0;
    for (let j = i - 1; j >= 0; j--) {
      sum += ratios[j];
      const cnt = i - j;
      if (cnt > maxPerRow) break;
      if (sum > targetSum * 1.4 && cnt > 1) break;
      const isLast = i === n;
      let cost: number;
      if (isLast && sum < targetSum) {
        cost = Math.pow(Math.max(0, targetSum * 0.55 - sum), 2) * 0.6;
      } else {
        const diff = (sum - targetSum) / targetSum;
        cost =
          diff * diff * 10 +
          (sum < targetSum * 0.72 ? 3.5 : 0) +
          (cnt === 1 && sum < 1.15 ? 8 : 0);
      }
      if (dp[j] + cost < dp[i]) {
        dp[i] = dp[j] + cost;
        prev[i] = j;
      }
    }
  }
  const rows: HomeActivity[][] = [];
  for (let i = n; i > 0; i = prev[i]) rows.unshift(items.slice(prev[i], i));
  return rows;
}

function tabClass(a: HomeActivity) {
  if (a.categoryKey === 'only' || a.upcoming) return 'tab-crimson';
  if (a.categoryKey === 'live') return 'tab-gold';
  if (a.categoryKey === 'club') return 'tab-sky';
  return 'tab-ink';
}

function accentShadow(a: HomeActivity) {
  if (a.categoryKey === 'live') return 'var(--gold)';
  if (a.categoryKey === 'club') return 'var(--sky)';
  return 'var(--crimson)';
}

export default function PosterWall({
  locale,
  activities,
  schoolFilter,
  onClearSchoolFilter,
}: PosterWallProps) {
  const c = homeCopy[locale];
  const [view, setView] = useState<'wall' | 'index'>('wall');
  const [cat, setCat] = useState<'all' | HomeActivity['categoryKey']>('all');
  const [year, setYear] = useState('all');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [activeIndexSlug, setActiveIndexSlug] = useState(activities[0]?.slug || '');
  const [wallW, setWallW] = useState(1160);
  const wallRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wallRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) setWallW((prev) => (Math.abs(prev - w) > 2 ? w : prev));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [view]);

  const catCounts = useMemo(() => {
    const counts: Record<string, number> = { all: activities.length };
    for (const a of activities) counts[a.categoryKey] = (counts[a.categoryKey] || 0) + 1;
    return counts;
  }, [activities]);

  const years = useMemo(() => {
    const set = new Set<string>();
    for (const a of activities) set.add(a.year);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [activities]);

  const filteredList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activities.filter((a) => {
      if (cat !== 'all' && a.categoryKey !== cat) return false;
      if (year !== 'all' && a.year !== year) return false;
      if (schoolFilter && !a.schools.includes(schoolFilter)) return false;
      if (q) {
        const hay = `${a.title} ${a.venue} ${a.schools.join(' ')} ${a.hostLabel} ${a.summary} ${a.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activities, cat, year, schoolFilter, query]);

  const isUnfiltered = cat === 'all' && year === 'all' && !schoolFilter && !query.trim();
  const isMobile = wallW <= 600;
  const isTablet = !isMobile && wallW <= 900;
  const gap = isTablet ? 20 : 28;
  const targetSum = isTablet ? 1.65 : 2.3;
  const maxPerRow = isTablet ? 3 : 4;
  const maxTrailingH = isTablet ? 460 : 500;

  const { rowsToRender, shownCount } = useMemo(() => {
    if (isMobile) {
      const slice = isUnfiltered && !expanded ? filteredList.slice(0, INITIAL_MOBILE_SHOW) : filteredList;
      return { rowsToRender: slice.map((a) => [a]), shownCount: slice.length };
    }
    const allRows = packChronologicalRows(filteredList, targetSum, maxPerRow);
    const sliced = isUnfiltered && !expanded ? allRows.slice(0, INITIAL_ROWS) : allRows;
    return {
      rowsToRender: sliced,
      shownCount: sliced.reduce((sum, r) => sum + r.length, 0),
    };
  }, [filteredList, isMobile, isUnfiltered, expanded, targetSum, maxPerRow]);

  const activePreview =
    filteredList.find((x) => x.slug === activeIndexSlug) || filteredList[0] || null;

  const showExpandBtn =
    view === 'wall' &&
    isUnfiltered &&
    (shownCount < filteredList.length || (expanded && filteredList.length > INITIAL_MOBILE_SHOW));
  const resultNote = isUnfiltered ? '' : c.matchCount(filteredList.length);

  const catButtons: { key: 'all' | HomeActivity['categoryKey']; label: string }[] = [
    { key: 'all', label: c.allCat },
    { key: 'gathering', label: c.cats.gathering },
    { key: 'live', label: c.cats.live },
    { key: 'only', label: c.cats.only },
    { key: 'club', label: c.cats.club },
  ];

  let cardIndex = 0;

  return (
    <section className="wall-section" id="activities" aria-label={c.activitiesTitle}>
      <div className="content-wrap">
        <div className="section-head">
          <div className="section-head-left">
            <h2>{c.activitiesTitle}</h2>
          </div>
          <div className="head-controls">
            <div className="seg-group" role="group" aria-label={c.activitiesTitle}>
              <button
                className="seg-btn"
                type="button"
                aria-pressed={view === 'wall'}
                onClick={() => setView('wall')}
              >
                {c.viewWall}
              </button>
              <button
                className="seg-btn"
                type="button"
                aria-pressed={view === 'index'}
                onClick={() => setView('index')}
              >
                {c.viewIndex}
              </button>
            </div>
          </div>
        </div>

        <div className="filter-bar">
          <div className="chip-row" role="group" aria-label={c.activitiesTitle}>
            {catButtons.map((btn) => (
              <button
                key={btn.key}
                type="button"
                className={`chip${cat === btn.key ? ' active' : ''}`}
                onClick={() => setCat(btn.key)}
              >
                {btn.label} ({catCounts[btn.key] || 0})
              </button>
            ))}
          </div>
          <div className="filter-right">
            <select
              className="year-select"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              aria-label={c.allYears}
            >
              <option value="all">{c.allYears}</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                  {c.yearSuffix}
                </option>
              ))}
            </select>
            <input
              className="search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={c.searchPlaceholder}
              aria-label={c.searchPlaceholder}
            />
            {schoolFilter && (
              <span className="active-school-pill">
                <span>
                  {c.schoolFilterPrefix}
                  {schoolFilter}
                </span>
                <button
                  type="button"
                  aria-label={c.closeLabel}
                  onClick={onClearSchoolFilter}
                >
                  ×
                </button>
              </span>
            )}
          </div>
        </div>

        <div className="poster-wall" ref={wallRef} hidden={view !== 'wall'}>
          {!filteredList.length ? (
            <p style={{ fontSize: 18, color: 'var(--ink-2)', padding: '24px 0' }}>{c.noMatch}</p>
          ) : (
            rowsToRender.map((row, rIdx) => {
              const sum = row.reduce((s, a) => s + itemRatio(a), 0);
              const usable = wallW - (row.length - 1) * gap - row.length * CHROME_X;
              const rawH = usable / sum;
              const isTrailingShort = rIdx === rowsToRender.length - 1 && sum < targetSum * 0.82;
              const rowH =
                isTrailingShort || (row.length === 1 && sum < 1.2)
                  ? Math.min(rawH, maxTrailingH)
                  : rawH;

              return (
                <div className="wall-row" key={row.map((x) => x.slug).join('|')}>
                  {row.map((a) => {
                    const idx = cardIndex++;
                    const r = itemRatio(a);
                    const isWide = r >= 1.25;
                    const cardW = isMobile ? undefined : r * rowH + CHROME_X;
                    const schoolsTxt =
                      a.schools.length > 3
                        ? `${a.schools.slice(0, 3).join('、')}${c.moreSchools(a.schools.length)}`
                        : a.schools.join('、') || a.hostLabel;

                    return (
                      <a
                        key={a.slug}
                        href={a.href}
                        className={`poster-card${a.categoryKey === 'only' ? ' is-tho' : ''}${isWide ? ' is-wide' : ''}`}
                        style={{
                          flex: cardW ? `0 0 ${cardW.toFixed(2)}px` : undefined,
                          ['--accent-shadow' as string]: accentShadow(a),
                        }}
                      >
                        <div className={`poster-tab ${tabClass(a)}`}>
                          <time>{fmtYm(a.date)}</time>
                          <span>{a.upcoming ? c.upcomingTag : a.categoryLabel}</span>
                        </div>
                        <div className="poster-mat">
                          {a.posterSrc ? (
                            <div
                              className="poster-frame"
                              style={{ aspectRatio: `${a.width} / ${a.height}` }}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={a.posterSrc}
                                width={a.width}
                                height={a.height}
                                loading={idx < 8 ? 'eager' : 'lazy'}
                                alt={a.title}
                              />
                            </div>
                          ) : (
                            <div className="poster-text-plaque">
                              <span className="plaque-badge">{c.textRecord}</span>
                              <div className="plaque-big" lang={a.contentLocale}>
                                {a.title}
                              </div>
                              <div style={{ fontSize: 14, opacity: 0.85 }}>{a.summary}</div>
                            </div>
                          )}
                        </div>
                        <div className="poster-body">
                          <h3 className="poster-title" lang={a.contentLocale}>
                            {a.title}
                          </h3>
                          {schoolsTxt && <p className="poster-schools">{schoolsTxt}</p>}
                          {a.venue && <p className="poster-venue">{a.venue.split('，')[0]}</p>}
                        </div>
                      </a>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        <div className="index-layout" hidden={view !== 'index'}>
          <ol className="index-list">
            {!filteredList.length ? (
              <li style={{ padding: '24px 0', fontSize: 17 }}>{c.noMatch}</li>
            ) : (
              filteredList.map((a) => {
                const catCls =
                  a.categoryKey === 'only'
                    ? 'cat-only'
                    : a.categoryKey === 'live'
                      ? 'cat-live'
                      : a.categoryKey === 'club'
                        ? 'cat-club'
                        : '';
                const schoolsTxt =
                  a.schools.length > 4
                    ? `${a.schools.slice(0, 4).join('、')}${c.moreSchools(a.schools.length)}`
                    : a.schools.join('、') || a.hostLabel;
                return (
                  <li key={a.slug}>
                    <a
                      href={a.href}
                      className={`index-row${activePreview?.slug === a.slug ? ' active' : ''}`}
                      onMouseEnter={() => setActiveIndexSlug(a.slug)}
                      onFocus={() => setActiveIndexSlug(a.slug)}
                    >
                      <span className="idx-date">{fmtDate(a.date)}</span>
                      <span className={`idx-cat ${catCls}`}>{a.categoryLabel}</span>
                      <span>
                        <span className="idx-title" lang={a.contentLocale}>
                          {a.title}
                        </span>
                        <span className="idx-sub">
                          {schoolsTxt}
                          {a.venue ? ` · ${a.venue.split('，')[0]}` : ''}
                        </span>
                      </span>
                    </a>
                  </li>
                );
              })
            )}
          </ol>
          {activePreview && (
            <aside className="index-preview">
              {activePreview.posterSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  className="index-preview-img"
                  src={activePreview.posterSrc}
                  alt={activePreview.title}
                />
              ) : (
                <div className="poster-text-plaque" style={{ marginBottom: 14 }}>
                  <span className="plaque-badge">{c.textRecord}</span>
                  <div className="plaque-big" lang={activePreview.contentLocale}>
                    {activePreview.title}
                  </div>
                </div>
              )}
              <h3 lang={activePreview.contentLocale}>{activePreview.title}</h3>
              <p>{activePreview.summary || activePreview.venue}</p>
              <a
                className="scta-btn scta-btn-primary"
                style={{ width: '100%' }}
                href={activePreview.href}
              >
                {c.viewDetail}
              </a>
            </aside>
          )}
        </div>

        <div className="wall-footer" hidden={!showExpandBtn && !resultNote}>
          {showExpandBtn && (
            <button
              className="scta-btn scta-btn-secondary"
              type="button"
              onClick={() => {
                const next = !expanded;
                setExpanded(next);
                if (!next) {
                  document.getElementById('activities')?.scrollIntoView({ behavior: 'smooth' });
                }
              }}
            >
              {expanded ? c.collapseWall : c.expandWall(shownCount, filteredList.length)}
            </button>
          )}
          {resultNote && <span className="wall-footer-note">{resultNote}</span>}
        </div>
      </div>
    </section>
  );
}
