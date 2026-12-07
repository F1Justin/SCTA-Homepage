'use client';

import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import type { Locale } from '@/i18n/routing';
import {
  mountEstuaryField,
  type EstuaryAnchor,
  type EstuaryCampus,
  type EstuaryEvent,
  type EstuaryHandle,
} from '@/lib/estuary-engine';
import type { HomeActivity, HomeSchool } from './types';
import { homeCopy } from './copy';

export interface EstuaryHeroRef {
  showSchool: (schoolId: string) => void;
  hasSchoolOnMap: (schoolId: string) => boolean;
}

interface EstuaryHeroProps {
  locale: Locale;
  activities: HomeActivity[];
  programme: HomeActivity[];
  hasUpcoming: boolean;
  schools: HomeSchool[];
  onOpenSchool: (school: HomeSchool) => void;
}

interface ActHudState {
  date: string;
  index: string;
  title: string;
  shortTitle: string;
  sub: string;
  href: string;
  swap: boolean;
}

interface SchoolFocusState {
  school: HomeSchool | null;
  name: string;
  campusLabel: string;
  eventCount: number;
  primaryQq: string;
  primaryGroupName: string;
}

function fmtDotDate(iso: string) {
  return iso.slice(0, 10).replace(/-/g, '.');
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function shortenTitle(title: string) {
  const colonParts = title.split(/[：:]/);
  if (colonParts.length >= 2) {
    const tail = colonParts[1].trim();
    if (tail.length >= 3 && tail.length <= 14) return tail;
  }
  const pipeParts = title.split(/[|｜]/);
  if (pipeParts.length >= 2) {
    const head = pipeParts[0].trim();
    const tail = pipeParts[1].trim();
    if (/^live$/i.test(head) && tail.length >= 3) return tail;
    if (head.length >= 4 && head.length <= 14) return head;
  }
  return title.length <= 14 ? title : title.slice(0, 13) + '…';
}

const colophonSub = {
  zh: {
    dollCoord: '31°14′N  121°28′E',
    dollSub: (n: number) => `上海高校东方联合会 / ${n} 所成员高校`,
    eventsCount: (n: number) => `${n} 场关联活动`,
    qqPrefix: 'QQ',
    offSeasonNote: '近期暂无待办新场次，可先浏览历届归档或加入高校社团',
  },
  en: {
    dollCoord: '31°14′N  121°28′E',
    dollSub: (n: number) => `SCTA / ${n} Member Universities`,
    eventsCount: (n: number) => `${n} events`,
    qqPrefix: 'QQ',
    offSeasonNote: 'No upcoming gatherings yet — explore past archives or campus circles',
  },
  ja: {
    dollCoord: '31°14′N  121°28′E',
    dollSub: (n: number) => `上海高校東方連合会 / ${n} 大学`,
    eventsCount: (n: number) => `${n} 件のイベント`,
    qqPrefix: 'QQ',
    offSeasonNote: '予定中のイベントはありません。過去の記録やサークル一覧をご覧ください',
  },
};

const EstuaryHero = forwardRef<EstuaryHeroRef, EstuaryHeroProps>(function EstuaryHero(
  { locale, activities, programme, hasUpcoming, schools, onOpenSchool },
  ref,
) {
  const c = homeCopy[locale];
  const cs = colophonSub[locale];
  const fieldRef = useRef<HTMLDivElement>(null);
  const efRef = useRef<EstuaryHandle | null>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const beaconRef = useRef<HTMLAnchorElement>(null);
  const schoolCardRef = useRef<HTMLDivElement>(null);
  const leaderSvgRef = useRef<SVGSVGElement>(null);
  const leaderLineRef = useRef<SVGLineElement>(null);
  const leaderDotRef = useRef<SVGCircleElement>(null);

  const [live, setLive] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [morphState, setMorphState] = useState<'doll' | 'morphing' | 'estuary'>('doll');
  const [tip, setTip] = useState<{ school: string; campus: string; x: number; y: number } | null>(null);
  const [actHud, setActHud] = useState<ActHudState>({
    date: '',
    index: '',
    title: '',
    shortTitle: '',
    sub: '',
    href: '',
    swap: false,
  });
  const [mapSchool, setMapSchool] = useState<SchoolFocusState | null>(null);

  const schoolsRef = useRef(schools);
  schoolsRef.current = schools;
  const activitiesRef = useRef(activities);
  activitiesRef.current = activities;

  useImperativeHandle(ref, () => ({
    showSchool(schoolId: string) {
      efRef.current?.showSchool(schoolId);
    },
    hasSchoolOnMap(schoolId: string) {
      return Boolean(efRef.current?.meta?.schools?.[schoolId]);
    },
  }));

  useEffect(() => {
    const el = fieldRef.current;
    if (!el) return;
    let cancelled = false;
    let handle: EstuaryHandle | null = null;
    let swapTimer = 0;

    function updateSpatialOverlays(anchor: EstuaryAnchor) {
      const progEl = progressRef.current;
      const beaconEl = beaconRef.current;
      const cardEl = schoolCardRef.current;
      const svgEl = leaderSvgRef.current;
      const lineEl = leaderLineRef.current;
      const dotEl = leaderDotRef.current;

      if (progEl) {
        progEl.style.transform = `scaleX(${anchor.kind === 'event' ? anchor.progress.toFixed(4) : '0'})`;
      }

      const isDesktop = anchor.w > 1080;
      const shellOffset = Math.max(0, (anchor.w - 1360) / 2);
      const safeLeft = isDesktop ? Math.min(anchor.w * 0.52, shellOffset + 636) : 16;

      // 1. Pin-side whisper beacon during Estuary event story (blooms in exact unison with crimson pin)
      if (beaconEl) {
        if (
          anchor.kind === 'event' &&
          anchor.pinVisible &&
          isDesktop &&
          anchor.x > safeLeft - 40 &&
          anchor.y > 40 &&
          anchor.y < anchor.h - 40
        ) {
          const flipLeft = anchor.x > anchor.w - 220;
          const bx = flipLeft ? anchor.x - 16 : anchor.x + 16;
          const by = Math.max(44, Math.min(anchor.h - 110, anchor.y - 6));
          beaconEl.style.opacity = '1';
          beaconEl.style.pointerEvents = 'auto';
          beaconEl.style.transform = flipLeft
            ? `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0) translate(-100%, -50%)`
            : `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0) translate(0, -50%)`;
        } else {
          beaconEl.style.opacity = '0';
          beaconEl.style.pointerEvents = 'none';
        }
      }

      // 2. Pin-anchored Floating Heraldic Card + SVG diagonal hairline during School Focus
      if (cardEl && svgEl && lineEl && dotEl) {
        if (anchor.kind === 'school') {
          if (isDesktop) {
            const cardW = cardEl.offsetWidth || 308;
            const cardH = cardEl.offsetHeight || 96;
            const pad = 22;
            const gapX = 58;
            let cx: number;
            let onRight = true;
            if (anchor.x + gapX + cardW <= anchor.w - pad) {
              cx = anchor.x + gapX;
              onRight = true;
            } else if (anchor.x - gapX - cardW >= safeLeft) {
              cx = anchor.x - gapX - cardW;
              onRight = false;
            } else {
              cx = Math.max(safeLeft, Math.min(anchor.w - cardW - pad, anchor.x + 32));
              onRight = cx >= anchor.x;
            }
            const cy = Math.max(88, Math.min(anchor.h - cardH - 42, anchor.y - cardH * 0.65));
            cardEl.style.left = `${cx.toFixed(1)}px`;
            cardEl.style.top = `${cy.toFixed(1)}px`;
            cardEl.style.opacity = '1';

            const lx = onRight ? cx : cx + cardW;
            const ly = cy + cardH * 0.5;
            svgEl.setAttribute('viewBox', `0 0 ${anchor.w} ${anchor.h}`);
            svgEl.style.opacity = '1';
            lineEl.setAttribute('x1', anchor.x.toFixed(1));
            lineEl.setAttribute('y1', anchor.y.toFixed(1));
            lineEl.setAttribute('x2', lx.toFixed(1));
            lineEl.setAttribute('y2', ly.toFixed(1));
            dotEl.setAttribute('cx', anchor.x.toFixed(1));
            dotEl.setAttribute('cy', anchor.y.toFixed(1));
          } else {
            cardEl.style.left = '';
            cardEl.style.top = '';
            cardEl.style.opacity = '1';
            svgEl.style.opacity = '0';
          }
        } else {
          cardEl.style.opacity = '0';
          svgEl.style.opacity = '0';
        }
      }
    }

    mountEstuaryField(el, {
      base: '/estuary-field/',
      tilt: 56,
      estFov: 34,
      radius: 2.9,
      grow: 1.9,
      lift: 1.5,
      margin: 0.94,
      intro: true,
      holdDoll: 2.65,
      morphDur: 4.0,
      dollShift: () => (window.innerWidth > 1080 ? [0.42, -0.06] : [0, 0.02]),
      shift: () => (window.innerWidth > 1080 ? [0.48, 0.14] : [0, 0.06]),
      zoom: window.innerWidth > 1080 ? 1.94 : 1.5,
      onMorph(st) {
        if (cancelled) return;
        setMorphState(st);
        if (st === 'doll') {
          setMapSchool(null);
          setActHud({ date: '', index: '', title: '', shortTitle: '', sub: '', href: '', swap: false });
        }
      },
      onHover(campus: EstuaryCampus | null, pos?: [number, number]) {
        if (cancelled) return;
        if (!campus || !pos) {
          setTip(null);
          return;
        }
        const sName = handle?.meta?.schools?.[campus.school]?.name || campus.school;
        setTip({ school: sName, campus: campus.name, x: pos[0], y: pos[1] });
      },
      onAct(e: EstuaryEvent, i: number, n: number) {
        if (cancelled) return;
        setActHud((prev) => ({ ...prev, swap: true }));
        window.clearTimeout(swapTimer);
        swapTimer = window.setTimeout(() => {
          if (cancelled) return;
          const slug = e.id || e.slug || '';
          const matched = activitiesRef.current.find((a) => a.slug === slug);
          const names = e.schools
            .map((id) => {
              const s = schoolsRef.current.find((x) => x.id === id);
              return s?.name || handle?.meta?.schools?.[id]?.name;
            })
            .filter(Boolean) as string[];
          const hostTxt =
            e.kind === 'all'
              ? c.onlyHost
              : names.slice(0, 3).join('、') +
                (e.schools.length > 3 ? c.moreSchools(e.schools.length) : '');
          const displayTitle = matched?.title || e.title;
          const fallbackHref =
            (locale === 'zh' ? '' : '/' + locale) + '/activities/' + encodeURIComponent(slug);
          setActHud({
            date: fmtDotDate(e.date),
            index: `${pad2(i + 1)} / ${pad2(n)}`,
            title: displayTitle,
            shortTitle: shortenTitle(displayTitle),
            sub: hostTxt,
            href: matched?.href || fallbackHref,
            swap: false,
          });
        }, 160);
      },
      onSchool(sid, campus, evs, schoolCampuses) {
        if (cancelled) return;
        const metaSchool = handle?.meta?.schools?.[sid];
        if (!metaSchool) return;
        const match =
          schoolsRef.current.find((x) => x.id === sid || x.originalName === metaSchool.name) || null;
        const cnt = (schoolCampuses && schoolCampuses.length) || 1;
        const linkedCount = match
          ? activitiesRef.current.filter((a) => a.schoolIds.includes(match.id)).length
          : evs.length;
        const firstGroup =
          match?.groups.find((g) => g.kind === 'campus' && /^\d+$/.test(g.number)) ||
          match?.groups.find((g) => /^\d+$/.test(g.number)) ||
          match?.groups[0];
        setMapSchool({
          school: match,
          name: match ? match.name : metaSchool.name,
          campusLabel: cnt > 1 ? c.campusesCount(cnt) : campus.name,
          eventCount: linkedCount,
          primaryQq: firstGroup && /^\d+$/.test(firstGroup.number) ? firstGroup.number : '',
          primaryGroupName: firstGroup?.name || '',
        });
      },
      onResume() {
        if (cancelled) return;
        setMapSchool(null);
      },
      onAnchor: updateSpatialOverlays,
    })
      .then((api) => {
        if (cancelled) {
          api.destroy();
          return;
        }
        handle = api;
        efRef.current = api;
        setLive(true);
      })
      .catch(() => {
        if (!cancelled) setFallback(true);
      });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && efRef.current?.mode === 'school') {
        if (document.querySelector('.modal-backdrop.on')) return;
        setMapSchool(null);
        efRef.current.resumeStory();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelled = true;
      window.clearTimeout(swapTimer);
      window.removeEventListener('keydown', onKeyDown);
      if (handle) handle.destroy();
      efRef.current = null;
    };
  }, [c, locale]);

  return (
    <section className="scta-hero" aria-label={c.kicker}>
      <div className={`field-wrap${live ? ' live' : ''}`} ref={fieldRef}>
        {fallback ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="field-poster" src="/estuary-field/poster.svg" alt={c.kicker} />
        ) : (
          <noscript>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="field-poster" src="/estuary-field/poster.svg" alt={c.kicker} />
          </noscript>
        )}

        {/* Hover tooltip on campus nodes */}
        <div
          className={`map-tip${tip && !mapSchool ? ' on' : ''}`}
          style={tip ? { left: `${tip.x}px`, top: `${tip.y}px` } : undefined}
        >
          {tip ? (
            <>
              {tip.school}
              <small>{tip.campus}</small>
            </>
          ) : null}
        </div>

        {/* Pin-anchored cartographic whisper label for active Estuary event */}
        <a
          ref={beaconRef}
          href={actHud.href || '#activities'}
          className="pin-beacon"
          onClick={(e) => e.stopPropagation()}
          onMouseEnter={() => efRef.current?.pause(true)}
          onMouseLeave={() => efRef.current?.pause(false)}
          aria-hidden={!actHud.title || Boolean(mapSchool)}
          tabIndex={actHud.title && !mapSchool ? 0 : -1}
        >
          <span className="pin-beacon-text">{actHud.shortTitle}</span>
        </a>

        {/* Architectural hairline leader connecting focused crimson pin to floating school card */}
        <svg className="school-focus-leader" ref={leaderSvgRef} aria-hidden="true">
          <line ref={leaderLineRef} x1="0" y1="0" x2="0" y2="0" />
          <circle ref={leaderDotRef} cx="0" cy="0" r="3.2" />
        </svg>

        {/* Zero-button Floating Heraldic School Focus Card */}
        <div
          ref={schoolCardRef}
          className={`school-focus-card${mapSchool ? ' on' : ''}`}
          role={mapSchool?.school ? 'button' : undefined}
          tabIndex={mapSchool?.school ? 0 : -1}
          aria-live="polite"
          onClick={(e) => {
            e.stopPropagation();
            if (mapSchool?.school) onOpenSchool(mapSchool.school);
          }}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && mapSchool?.school) {
              e.preventDefault();
              e.stopPropagation();
              onOpenSchool(mapSchool.school);
            }
          }}
        >
          {mapSchool?.school?.logo && (
            <div className="sfc-crest-wrap">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="sfc-crest" src={mapSchool.school.logo} alt={mapSchool.name} />
            </div>
          )}
          <div className="sfc-body">
            <div className="sfc-head">
              <strong className="sfc-name">{mapSchool?.name}</strong>
              {mapSchool?.school && (
                <span className="sfc-arrow" aria-hidden="true">
                  ↗
                </span>
              )}
            </div>
            <div className="sfc-meta">
              <span className="sfc-campus">{mapSchool?.campusLabel}</span>
              {mapSchool && mapSchool.eventCount > 0 && (
                <span className="sfc-events">/ {cs.eventsCount(mapSchool.eventCount)}</span>
              )}
            </div>
            {mapSchool?.primaryQq && (
              <div className="sfc-qq">
                <span className="sfc-qq-num">
                  {cs.qqPrefix} {mapSchool.primaryQq}
                </span>
                {mapSchool.primaryGroupName && (
                  <span className="sfc-qq-name">{mapSchool.primaryGroupName}</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="hero-shell">
        <div className="hero-col">
          <div className="hero-copy">
            <div className="hero-kicker">
              <span className="hero-kicker-bar" />
              <span>{c.kicker}</span>
            </div>
            <h1>
              {c.h1Line1}
              <br />
              {c.h1Line2}
            </h1>
            <div className="hero-quote">
              <p>{c.quote1}</p>
              <p>
                {c.quote2Prefix}
                <span className="hl-crimson">{c.quote2Hl1}</span>
                {c.quote2Mid}
                <span className="hl-sky">{c.quote2Hl2}</span>
                {c.quote2Suffix}
              </p>
            </div>
            <div className="hero-actions">
              <a className="scta-btn scta-btn-primary" href="#activities">
                {c.ctaActivities}
              </a>
              <a className="scta-btn scta-btn-secondary" href="#schools">
                {c.ctaSchools}
              </a>
            </div>
          </div>

          {programme.length > 0 && (
            <div className={`schedule-plinth${hasUpcoming ? '' : ' is-quiet'}`}>
              <div className="schedule-head">
                <h2>{hasUpcoming ? c.upcomingHead : c.recentHead}</h2>
                <a className="schedule-more" href="#activities">
                  {c.allActivities}
                </a>
              </div>
              <ul className="schedule-list">
                {programme.map((a) => {
                  const isJoint = a.schools.length > 1;
                  const tagTxt = isJoint
                    ? c.jointBadge(a.schools.length)
                    : a.schools[0] || a.hostLabel || a.categoryLabel;
                  return (
                    <li key={a.slug}>
                      <a
                        className="schedule-item"
                        href={a.href}
                        onMouseEnter={() => {
                          if (efRef.current && efRef.current.mode !== 'school') {
                            efRef.current.focusEvent(a.slug);
                          }
                        }}
                        onFocus={() => {
                          if (efRef.current && efRef.current.mode !== 'school') {
                            efRef.current.focusEvent(a.slug);
                          }
                        }}
                        onMouseLeave={() => {
                          if (efRef.current && efRef.current.mode === 'event') {
                            efRef.current.resumeStory();
                          }
                        }}
                        onBlur={() => {
                          if (efRef.current && efRef.current.mode === 'event') {
                            efRef.current.resumeStory();
                          }
                        }}
                      >
                        <span className="schedule-date">{fmtDotDate(a.date)}</span>
                        <span className="schedule-main">
                          <span className="schedule-title" lang={a.contentLocale}>
                            {a.title}
                          </span>
                          {a.venue && <span className="schedule-venue">{a.venue}</span>}
                        </span>
                        <span className={`schedule-tag${isJoint ? ' joint' : ''}`}>{tagTxt}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
              {!hasUpcoming && <p className="schedule-quiet-note">{cs.offSeasonNote}</p>}
            </div>
          )}
        </div>

        {/* Quiet, borderless, zero-button stone-printed folio colophon */}
        <div className="hero-right">
          <div className={`hero-folio${mapSchool ? ' is-hidden' : ''}`}>
            <div className="folio-rule" aria-hidden="true">
              <span
                className={`folio-rule-fill${morphState !== 'estuary' ? ' is-doll' : ''}`}
                ref={progressRef}
              />
            </div>

            {morphState === 'estuary' && actHud.title ? (
              <a
                href={actHud.href}
                className={`folio-link${actHud.swap ? ' swap' : ''}`}
                onMouseEnter={() => efRef.current?.pause(true)}
                onMouseLeave={() => efRef.current?.pause(false)}
              >
                <div className="folio-meta">
                  <span className="folio-date">{actHud.date}</span>
                  <span className="folio-idx">{actHud.index}</span>
                </div>
                <div className="folio-title">
                  <span>{actHud.title}</span>
                  <span className="folio-arrow" aria-hidden="true">
                    ↗
                  </span>
                </div>
                {actHud.sub && <div className="folio-sub">{actHud.sub}</div>}
              </a>
            ) : (
              <div className="folio-static">
                <div className="folio-meta">
                  <span className="folio-date">{cs.dollCoord}</span>
                </div>
                <div className="folio-title">{c.dollTitle}</div>
                <div className="folio-sub">{cs.dollSub(schools.length)}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
});

export default EstuaryHero;
