'use client';

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Locale } from '@/i18n/routing';
import precomputedJson from '@/data/poster-layout.generated.json';
import {
  cardTiltDeg,
  pickProfileKey,
  posterAspectRatio,
  solvePosterWallLayout,
  type PosterLayoutResult,
  type PrecomputedPosterLayouts,
} from '@/lib/poster-layout';
import type { HomeActivity } from './types';
import { homeCopy } from './copy';

const precomputed = precomputedJson as PrecomputedPosterLayouts;

interface PosterWallProps {
  locale: Locale;
  activities: HomeActivity[];
  schoolFilter?: string;
  onClearSchoolFilter?: () => void;
  initialExpanded?: boolean;
  initialCat?: 'all' | HomeActivity['categoryKey'];
  initialYear?: string;
  initialQuery?: string;
  asMainPage?: boolean;
  introText?: string;
}

const INITIAL_ROWS = 3;
const INITIAL_MOBILE_SHOW = 6;

function fmtYm(iso: string) {
  return iso.slice(0, 7).replace('-', '.');
}

function fmtDate(iso: string) {
  return iso.slice(0, 10).replace(/-/g, '.');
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

function canUsePrecomputed(items: HomeActivity[]) {
  if (items.length !== precomputed.slugOrder.length) return false;
  for (let i = 0; i < items.length; i++) {
    if (items[i].slug !== precomputed.slugOrder[i]) return false;
  }
  return true;
}

export default function PosterWall({
  locale,
  activities,
  schoolFilter = '',
  onClearSchoolFilter,
  initialExpanded = false,
  initialCat = 'all',
  initialYear = 'all',
  initialQuery = '',
  asMainPage = false,
  introText,
}: PosterWallProps) {
  const c = homeCopy[locale];
  const [view, setView] = useState<'wall' | 'index'>('wall');
  const [cat, setCat] = useState<'all' | HomeActivity['categoryKey']>(initialCat);
  const [year, setYear] = useState(initialYear);
  const [yearOpen, setYearOpen] = useState(false);
  const [query, setQuery] = useState(initialQuery);
  const [expanded, setExpanded] = useState(initialExpanded);
  const [activeIndexSlug, setActiveIndexSlug] = useState(activities[0]?.slug || '');
  const [wallW, setWallW] = useState(1160);
  const wallRef = useRef<HTMLDivElement>(null);
  const yearPickerRef = useRef<HTMLDivElement>(null);
  const yearTrigger = useRef<HTMLButtonElement>(null);
  const yearListId = useId();
  const archiveHref = (locale === 'zh' ? '' : '/' + locale) + '/activities';

  function setArchiveParam(name: string, value: string) {
    if (!asMainPage) return;
    const url = new URL(window.location.href);
    if (name === 'type') url.searchParams.delete('category');
    if (value && value !== 'all') url.searchParams.set(name, value);
    else url.searchParams.delete(name);
    window.history.replaceState(null, '', url);
  }

  function chooseYear(value: string) {
    setYear(value);
    setArchiveParam('year', value);
    setYearOpen(false);
    yearTrigger.current?.focus();
  }

  function yearListKeys(event: KeyboardEvent<HTMLUListElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      setYearOpen(false);
      yearTrigger.current?.focus();
      return;
    }
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    const options = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role=option]'));
    const active = options.indexOf(document.activeElement as HTMLButtonElement);
    const direction = event.key === 'ArrowUp' ? -1 : 1;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (active + direction + options.length) % options.length;
    event.preventDefault();
    options[next]?.focus();
  }

  useEffect(() => {
    if (!yearOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (yearPickerRef.current && !yearPickerRef.current.contains(e.target as Node)) {
        setYearOpen(false);
      }
    };
    const box = yearPickerRef.current;
    const selected = box?.querySelector<HTMLButtonElement>('[aria-selected=true]') ??
      box?.querySelector<HTMLButtonElement>('[role=option]');
    selected?.focus();
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [yearOpen]);

  useEffect(() => {
    const el = wallRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) setWallW((prev) => (Math.abs(prev - w) > 2 ? w : prev));
    };
    measure();
    if (typeof ResizeObserver !== 'function') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [view]);

  const bySlug = useMemo(() => new Map(activities.map((a) => [a.slug, a])), [activities]);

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
        const hay =
          a.searchText ||
          `${a.title} ${a.venue} ${a.schools.join(' ')} ${a.hostLabel} ${a.summary} ${a.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activities, cat, year, schoolFilter, query]);

  const isUnfiltered = cat === 'all' && year === 'all' && !schoolFilter && !query.trim();
  const profileKey = pickProfileKey(wallW);
  const isMobile = profileKey === 'mobile';

  const layout: PosterLayoutResult = useMemo(() => {
    if (!isMobile && isUnfiltered && canUsePrecomputed(filteredList)) {
      return precomputed.profiles[profileKey];
    }
    return solvePosterWallLayout(filteredList, wallW);
  }, [filteredList, isMobile, isUnfiltered, profileKey, wallW]);

  const { rowsToRender, shownCount } = useMemo(() => {
    if (isMobile) {
      const slice =
        !initialExpanded && isUnfiltered && !expanded
          ? layout.rows.slice(0, INITIAL_MOBILE_SHOW)
          : layout.rows;
      return { rowsToRender: slice, shownCount: slice.length };
    }
    const sliced =
      !initialExpanded && isUnfiltered && !expanded
        ? layout.rows.slice(0, INITIAL_ROWS)
        : layout.rows;
    return {
      rowsToRender: sliced,
      shownCount: sliced.reduce((sum, r) => sum + r.cards.length, 0),
    };
  }, [layout.rows, isMobile, initialExpanded, isUnfiltered, expanded]);

  const activePreview =
    filteredList.find((x) => x.slug === activeIndexSlug) || filteredList[0] || null;

  const showExpandBtn =
    !initialExpanded &&
    view === 'wall' &&
    isUnfiltered &&
    (shownCount < filteredList.length || (expanded && filteredList.length > INITIAL_MOBILE_SHOW));
  const resultNote =
    isUnfiltered && !asMainPage ? '' : c.matchCount(filteredList.length);

  const catButtons: { key: 'all' | HomeActivity['categoryKey']; label: string }[] = (
    [
      { key: 'all', label: c.allCat },
      { key: 'gathering', label: c.cats.gathering },
      { key: 'live', label: c.cats.live },
      { key: 'only', label: c.cats.only },
      { key: 'club', label: c.cats.club },
    ] as { key: 'all' | HomeActivity['categoryKey']; label: string }[]
  ).filter((btn) => btn.key === 'all' || (catCounts[btn.key] || 0) > 0);

  let cardIndex = 0;

  return (
    <section
      className={`wall-section${asMainPage ? ' wall-section-page' : ''}`}
      id="activities"
      aria-label={c.activitiesTitle}
    >
      <div className="content-wrap">
        <div className="section-head">
          <div className="section-head-left">
            {asMainPage ? <h1>{c.activitiesTitle}</h1> : <h2>{c.activitiesTitle}</h2>}
            {introText && <p className="section-head-intro">{introText}</p>}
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

        <form className="filter-bar" action={archiveHref} role="search" aria-label={c.activitiesTitle}
          onSubmit={(event) => event.preventDefault()}>
          <div className="chip-row" role="group" aria-label={c.activitiesTitle}>
            {catButtons.map((btn) => (
              <button
                key={btn.key}
                type="button"
                className={`chip${cat === btn.key ? ' active' : ''}`}
                aria-pressed={cat === btn.key}
                onClick={() => { setCat(btn.key); setArchiveParam('type', btn.key); }}
              >
                {btn.label} ({catCounts[btn.key] || 0})
              </button>
            ))}
          </div>
          <div className="filter-right">
            <div className="year-picker" ref={yearPickerRef} onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setYearOpen(false);
            }}>
              <button
                ref={yearTrigger}
                type="button"
                className={`year-trigger${year !== 'all' ? ' has-value' : ''}`}
                aria-haspopup="listbox"
                aria-expanded={yearOpen}
                aria-controls={yearListId}
                onClick={() => setYearOpen((open) => !open)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    setYearOpen(true);
                  }
                }}
              >
                <span>{year === 'all' ? c.allYears : `${year}${c.yearSuffix}`}</span>
                <svg
                  className={`year-chevron${yearOpen ? ' is-open' : ''}`}
                  width="11"
                  height="7"
                  viewBox="0 0 11 7"
                  aria-hidden="true"
                >
                  <path
                    d="M1 1.25L5.5 5.75L10 1.25"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="square"
                  />
                </svg>
              </button>
              <ul id={yearListId} className="year-menu" role="listbox" aria-label={c.allYears}
                hidden={!yearOpen} onKeyDown={yearListKeys}>
                {['all', ...years].map((value) => (
                  <li key={value} role="presentation">
                    <button
                      type="button"
                      role="option"
                      tabIndex={-1}
                      aria-selected={year === value}
                      className={`year-option${year === value ? ' active' : ''}`}
                      onClick={() => chooseYear(value)}
                    >
                      {value === 'all' ? c.allYears : value + c.yearSuffix}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <input
              className="search-input"
              type="search"
              name="q"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setArchiveParam('q', e.target.value); }}
              placeholder={c.searchPlaceholder}
              aria-label={c.searchPlaceholder}
            />
            {schoolFilter && onClearSchoolFilter && (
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
        </form>

        <div className="poster-wall" ref={wallRef} hidden={view !== 'wall'}>
          {!filteredList.length ? (
            <p style={{ fontSize: 18, color: 'var(--ink-2)', padding: '24px 0' }}>{c.noMatch}</p>
          ) : (
            rowsToRender.map((row) => {
              const rowClass = `wall-row align-${row.aligned}`;
              const rowStyle = !isMobile
                ? {
                    columnGap:
                      row.gapPct != null ? `${row.gapPct}%` : `${Math.round(row.gap)}px`,
                  }
                : undefined;

              return (
                <div
                  className={rowClass}
                  style={rowStyle}
                  key={row.cards.map((x) => x.slug).join('|')}
                >
                  {row.cards.map((cardSpec) => {
                    const a = bySlug.get(cardSpec.slug);
                    if (!a) return null;
                    const idx = cardIndex++;
                    const r = posterAspectRatio(a);
                    const isWide = r >= 1.25;
                    const isFeatured = a.prominence === 'featured';
                    const tilt = isMobile ? 0 : cardTiltDeg(a.slug, idx);
                    const schoolsTxt =
                      a.schools.length > 3
                        ? `${a.schools.slice(0, 3).join('、')}${c.moreSchools(a.schools.length)}`
                        : a.schools.join('、') || a.hostLabel;

                    return (
                      <a
                        key={a.slug}
                        href={a.href}
                        className={`poster-card${a.categoryKey === 'only' ? ' is-tho' : ''}${isFeatured ? ' is-featured' : ''}${isWide ? ' is-wide' : ''}`}
                        style={{
                          flex: isMobile ? undefined : `0 0 ${cardSpec.widthPct}%`,
                          ['--accent-shadow' as string]: accentShadow(a),
                          ['--tilt' as string]: `${tilt}deg`,
                        }}
                      >
                        <div className={`poster-tab ${tabClass(a)}`}>
                          <time dateTime={a.date.slice(0, 7)}>{fmtYm(a.date)}</time>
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
                                loading={asMainPage && idx < 3 ? 'eager' : 'lazy'}
                                fetchPriority={asMainPage && idx === 0 ? 'high' : undefined}
                                decoding="async"
                                alt=""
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
                      <time className="idx-date" dateTime={a.date}>{fmtDate(a.date)}</time>
                      <span className={`idx-cat ${catCls}`}>{a.categoryLabel}</span>
                      <span>
                        <span className="idx-title" lang={a.contentLocale}>
                          {a.title}
                        </span>
                        <span className="idx-sub">
                          {schoolsTxt}
                          {a.venue ? ` / ${a.venue.split('，')[0]}` : ''}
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
            <a
              className="scta-btn scta-btn-secondary"
              href={archiveHref}
              onClick={(event) => {
                if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                const next = !expanded;
                setExpanded(next);
                if (!next) {
                  document.getElementById('activities')?.scrollIntoView({ behavior: 'smooth' });
                }
              }}
            >
              {expanded ? c.collapseWall : c.expandWall}
            </a>
          )}
          {resultNote && <span className="wall-footer-note" role="status">{resultNote}</span>}
        </div>
      </div>
    </section>
  );
}
