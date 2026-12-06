'use client';

import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import type { Locale } from '@/i18n/routing';
import { mountEstuaryField, type EstuaryCampus, type EstuaryEvent, type EstuaryHandle } from '@/lib/estuary-engine';
import type { HomeActivity, HomeSchool } from './types';
import { homeCopy } from './copy';

export interface EstuaryHeroRef {
  showSchool: (schoolId: string) => void;
  hasSchoolOnMap: (schoolId: string) => boolean;
}

interface EstuaryHeroProps {
  locale: Locale;
  programme: HomeActivity[];
  hasUpcoming: boolean;
  schools: HomeSchool[];
  onOpenSchool: (school: HomeSchool) => void;
}

function fmtDotDate(iso: string) {
  return iso.slice(0, 10).replace(/-/g, '.');
}

const EstuaryHero = forwardRef<EstuaryHeroRef, EstuaryHeroProps>(function EstuaryHero(
  { locale, programme, hasUpcoming, schools, onOpenSchool },
  ref,
) {
  const c = homeCopy[locale];
  const fieldRef = useRef<HTMLDivElement>(null);
  const efRef = useRef<EstuaryHandle | null>(null);
  const [live, setLive] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [morphState, setMorphState] = useState<'doll' | 'morphing' | 'estuary'>('doll');
  const [paused, setPaused] = useState(false);
  const [tip, setTip] = useState<{ school: string; campus: string; x: number; y: number } | null>(null);
  const [actHud, setActHud] = useState<{ meta: string; title: string; sub: string; swap: boolean }>({
    meta: '',
    title: c.dollTitle,
    sub: '',
    swap: false,
  });
  const [mapSchool, setMapSchool] = useState<{
    school: HomeSchool | null;
    name: string;
    meta: string;
  } | null>(null);

  const schoolsRef = useRef(schools);
  schoolsRef.current = schools;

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
      dollShift: () => (window.innerWidth > 1080 ? [0.4, 0.08] : [0, 0.04]),
      shift: () => (window.innerWidth > 1080 ? [0.54, 0.04] : [0, 0.04]),
      zoom: window.innerWidth > 1080 ? 1.82 : 1.45,
      onMorph(st) {
        if (cancelled) return;
        setMorphState(st);
        if (st === 'doll') {
          setMapSchool(null);
          setActHud({ meta: '', title: c.dollTitle, sub: '', swap: false });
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
          const names = e.schools
            .map((id) => handle?.meta?.schools?.[id]?.name)
            .filter(Boolean) as string[];
          const hostTxt =
            e.kind === 'all'
              ? c.onlyHost
              : names.slice(0, 3).join('、') + (e.schools.length > 3 ? c.moreSchools(e.schools.length) : '');
          setActHud({
            meta: `${fmtDotDate(e.date)} · ${i + 1}/${n}`,
            title: e.title,
            sub: hostTxt,
            swap: false,
          });
        }, 180);
      },
      onSchool(sid, campus, _evs, schoolCampuses) {
        if (cancelled) return;
        const metaSchool = handle?.meta?.schools?.[sid];
        if (!metaSchool) return;
        const match =
          schoolsRef.current.find((x) => x.id === sid || x.originalName === metaSchool.name) || null;
        const cnt = (schoolCampuses && schoolCampuses.length) || 1;
        setMapSchool({
          school: match,
          name: match ? match.name : metaSchool.name,
          meta: cnt > 1 ? c.campusesCount(cnt) : campus.name,
        });
      },
      onResume() {
        if (cancelled) return;
        setMapSchool(null);
      },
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
  }, [c]);

  const morphLabel =
    morphState === 'doll' ? c.expandMap : morphState === 'morphing' ? c.morphing : c.rejoinDoll;

  return (
    <section className="scta-hero" aria-label={c.kicker}>
      <div className={`field-wrap${live ? ' live' : ''}`} ref={fieldRef}>
        {fallback ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="field-poster"
            src="/estuary-field/poster.svg"
            alt={c.kicker}
          />
        ) : (
          <noscript>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="field-poster"
              src="/estuary-field/poster.svg"
              alt={c.kicker}
            />
          </noscript>
        )}
        <div
          className={`map-tip${tip ? ' on' : ''}`}
          style={tip ? { left: `${tip.x}px`, top: `${tip.y}px` } : undefined}
        >
          {tip ? (
            <>
              {tip.school}
              <small>{tip.campus}</small>
            </>
          ) : null}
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
            <div className="schedule-plinth">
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
            </div>
          )}
        </div>

        <div className="hero-right">
          <div className={`map-school-pill${mapSchool ? ' on' : ''}`} aria-live="polite">
            {mapSchool?.school?.logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="msp-crest" src={mapSchool.school.logo} alt={mapSchool.name} />
            )}
            <span className="msp-name">{mapSchool?.name}</span>
            <span className="msp-meta">{mapSchool?.meta}</span>
            {mapSchool?.school && (
              <button
                className="msp-btn"
                type="button"
                onClick={() => mapSchool.school && onOpenSchool(mapSchool.school)}
              >
                {c.detailBtn}
              </button>
            )}
            <button
              className="msp-close"
              type="button"
              aria-label={c.closeLabel}
              onClick={() => {
                setMapSchool(null);
                efRef.current?.resumeStory();
              }}
            >
              ×
            </button>
          </div>

          <div className="map-bar" hidden={Boolean(mapSchool)}>
            <div className={`map-act${actHud.swap ? ' swap' : ''}`}>
              {actHud.meta && <div className="map-act-meta">{actHud.meta}</div>}
              <div className="map-act-title">{actHud.title}</div>
              {actHud.sub && <div className="map-act-sub">{actHud.sub}</div>}
            </div>
            <div className="map-controls">
              <button
                className="morph-btn"
                type="button"
                onClick={() => {
                  setMapSchool(null);
                  efRef.current?.toggleMorph();
                }}
              >
                {morphLabel}
              </button>
              <button
                type="button"
                aria-label="Previous"
                onClick={() => {
                  setMapSchool(null);
                  efRef.current?.goto(-1);
                }}
              >
                ‹
              </button>
              <button
                type="button"
                aria-label={paused ? 'Play' : 'Pause'}
                onClick={() => {
                  const next = !paused;
                  setPaused(next);
                  efRef.current?.pause(next);
                }}
              >
                {paused ? '▶' : '❙❙'}
              </button>
              <button
                type="button"
                aria-label="Next"
                onClick={() => {
                  setMapSchool(null);
                  efRef.current?.goto(1);
                }}
              >
                ›
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});

export default EstuaryHero;
