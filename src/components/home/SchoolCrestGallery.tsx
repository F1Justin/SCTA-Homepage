'use client';

import { useEffect, useState } from 'react';
import type { Locale } from '@/i18n/routing';
import InteractiveCrest from '@/components/InteractiveCrest';
import type { HomeActivity, HomeSchool } from './types';
import { homeCopy } from './copy';

interface SchoolCrestGalleryProps {
  locale: Locale;
  schools: HomeSchool[];
  activities: HomeActivity[];
  activeSchool: HomeSchool | null;
  onSelectSchool: (school: HomeSchool | null) => void;
  onFilterWall: (schoolName: string) => void;
  onLocateOnMap: (schoolId: string) => void;
  hasSchoolOnMap: (schoolId: string) => boolean;
}

function fmtDate(iso: string) {
  return iso.slice(0, 10).replace(/-/g, '.');
}

export default function SchoolCrestGallery({
  locale,
  schools,
  activities,
  activeSchool,
  onSelectSchool,
  onFilterWall,
  onLocateOnMap,
  hasSchoolOnMap,
}: SchoolCrestGalleryProps) {
  const c = homeCopy[locale];
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!activeSchool) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSelectSchool(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeSchool, onSelectSchool]);

  async function handleCopy(qq: string) {
    try {
      await navigator.clipboard.writeText(qq);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = qq;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopiedId(qq);
    window.setTimeout(() => setCopiedId((prev) => (prev === qq ? null : prev)), 1800);
  }

  const relEvents = activeSchool
    ? activities.filter(
        (a) => a.schoolIds.includes(activeSchool.id) || a.schools.includes(activeSchool.name),
      )
    : [];
  const campGs = activeSchool ? activeSchool.groups.filter((g) => g.kind === 'campus') : [];
  const evGs = activeSchool ? activeSchool.groups.filter((g) => g.kind === 'event') : [];
  const isCompact = Boolean(activeSchool && relEvents.length === 0 && campGs.length + evGs.length <= 2);
  const canLocate = Boolean(activeSchool && hasSchoolOnMap(activeSchool.id));

  return (
    <section className="schools-section" id="schools" aria-label={c.schoolsTitle}>
      <div className="content-wrap">
        <div className="section-head">
          <div className="section-head-left">
            <h2>{c.schoolsTitle}</h2>
          </div>
        </div>
        <div className="crest-grid">
          {schools.map((s) => (
            <button
              key={s.id}
              type="button"
              className="crest-tile"
              onClick={() => onSelectSchool(s)}
            >
              <span className="crest-stage">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="crest-logo" src={s.logo} loading="lazy" alt={s.name} />
              </span>
              <span className="crest-meta">
                <span className="crest-name" lang={s.contentLocale}>
                  {s.name}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {activeSchool && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={activeSchool.name}
          onClick={(e) => {
            if (e.target === e.currentTarget) onSelectSchool(null);
          }}
        >
          <div className={`school-modal${isCompact ? ' is-compact' : ''}`}>
            <button
              className="sm-close"
              type="button"
              aria-label={c.closeLabel}
              onClick={() => onSelectSchool(null)}
            >
              ×
            </button>
            <div className="sm-layout">
              <div className="sm-crest-plinth">
                <div className="sm-crest-top">
                  <InteractiveCrest
                    schoolId={activeSchool.id}
                    src={activeSchool.logo}
                    alt={activeSchool.name}
                    locale={locale}
                    className="sm-crest"
                    size={isCompact ? 196 : 224}
                  />
                  <h3 className="sm-plinth-name" lang={activeSchool.contentLocale}>
                    {activeSchool.name}
                  </h3>
                </div>
                <div className="sm-plinth-actions">
                  {relEvents.length > 0 && (
                    <button
                      className="sm-action-btn"
                      type="button"
                      onClick={() => {
                        const schoolName = activeSchool.name;
                        onSelectSchool(null);
                        onFilterWall(schoolName);
                      }}
                    >
                      {c.filterSchoolBtn(relEvents.length)}
                    </button>
                  )}
                  {canLocate && (
                    <button
                      className="sm-action-btn"
                      type="button"
                      onClick={() => {
                        const sid = activeSchool.id;
                        onSelectSchool(null);
                        onLocateOnMap(sid);
                      }}
                    >
                      {c.locateCampusBtn}
                    </button>
                  )}
                  <a className="sm-action-btn" href={activeSchool.href}>
                    {c.schoolPageBtn}
                  </a>
                </div>
              </div>

              <div className="sm-body">
                {campGs.length > 0 && (
                  <div className="sm-block">
                    <h4>{c.campusGroups}</h4>
                    <ul className="qq-list">
                      {campGs.map((g) => (
                        <li className="qq-item" key={g.name + g.number}>
                          <div style={{ minWidth: 0 }}>
                            <div className="qq-item-name" lang={g.contentLocale}>
                              {g.name}
                            </div>
                            <span className="qq-item-num">
                              {g.number ? `${c.qqPrefix}${g.number}` : c.maskedQqHint}
                            </span>
                            {g.description && g.description !== g.name && (
                              <div className="qq-item-desc" lang={g.contentLocale}>
                                {g.description}
                              </div>
                            )}
                          </div>
                          {g.number && (
                            <button
                              className={`qq-copy${copiedId === g.number ? ' done' : ''}`}
                              type="button"
                              onClick={() => handleCopy(g.number)}
                            >
                              {copiedId === g.number ? c.copied : c.copyQq}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {evGs.length > 0 && (
                  <div className="sm-block">
                    <h4>{c.eventGroups}</h4>
                    <ul className="qq-list">
                      {evGs.map((g) => (
                        <li className="qq-item is-event" key={g.name + g.number}>
                          <div style={{ minWidth: 0 }}>
                            <div className="qq-item-name" lang={g.contentLocale}>
                              {g.name}
                            </div>
                            <span className="qq-item-num">
                              {g.number ? `${c.qqPrefix}${g.number}` : c.maskedQqHint}
                            </span>
                            {g.description && g.description !== g.name && (
                              <div className="qq-item-desc" lang={g.contentLocale}>
                                {g.description}
                              </div>
                            )}
                          </div>
                          {g.number && (
                            <button
                              className={`qq-copy${copiedId === g.number ? ' done' : ''}`}
                              type="button"
                              onClick={() => handleCopy(g.number)}
                            >
                              {copiedId === g.number ? c.copied : c.copyQq}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {campGs.length === 0 && evGs.length === 0 && (
                  <div className="sm-block">
                    <h4>{c.contactGroups}</h4>
                    <div className="qq-item is-event">
                      <div>
                        <div className="qq-item-name">{c.allianceGroup}</div>
                        <span className="qq-item-num">{c.qqPrefix}949959173</span>
                      </div>
                      <button
                        className={`qq-copy${copiedId === '949959173' ? ' done' : ''}`}
                        type="button"
                        onClick={() => handleCopy('949959173')}
                      >
                        {copiedId === '949959173' ? c.copied : c.copyQq}
                      </button>
                    </div>
                  </div>
                )}

                {relEvents.length > 0 && (
                  <div className="sm-block">
                    <h4>{c.relatedEvents(relEvents.length)}</h4>
                    <div className="sm-ev-list">
                      {relEvents.map((e) => (
                        <a className="sm-ev-row" key={e.slug} href={e.href}>
                          <time>{fmtDate(e.date)}</time>
                          <strong lang={e.contentLocale}>{e.title}</strong>
                          <span>{e.categoryLabel} →</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
