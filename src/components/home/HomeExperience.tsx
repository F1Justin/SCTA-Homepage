'use client';

import { useRef, useState } from 'react';
import type { Locale } from '@/i18n/routing';
import { bilibili, repository } from '@/i18n/editorial';
import EstuaryHero, { type EstuaryHeroRef } from './EstuaryHero';
import PosterWall from './PosterWall';
import SchoolCrestGallery from './SchoolCrestGallery';
import type { HomeActivity, HomeSchool } from './types';
import { homeCopy } from './copy';

interface HomeExperienceProps {
  locale: Locale;
  activities: HomeActivity[];
  programme: HomeActivity[];
  hasUpcoming: boolean;
  schools: HomeSchool[];
  libraryHref: string;
}

const CONTRIBUTE_FORM = 'https://docs.qq.com/form/page/DQk1MaEpLQm9HbnRU#/fill';

export default function HomeExperience({
  locale,
  activities,
  programme,
  hasUpcoming,
  schools,
  libraryHref,
}: HomeExperienceProps) {
  const c = homeCopy[locale];
  const heroRef = useRef<EstuaryHeroRef>(null);
  const [activeSchool, setActiveSchool] = useState<HomeSchool | null>(null);
  const [schoolFilter, setSchoolFilter] = useState('');
  const [copiedMain, setCopiedMain] = useState(false);

  async function copyMainQq() {
    try {
      await navigator.clipboard.writeText('949959173');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = '949959173';
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopiedMain(true);
    window.setTimeout(() => setCopiedMain(false), 1800);
  }

  return (
    <div className="scta-home">
      <EstuaryHero
        ref={heroRef}
        locale={locale}
        activities={activities}
        programme={programme}
        hasUpcoming={hasUpcoming}
        schools={schools}
        onOpenSchool={(school) => setActiveSchool(school)}
      />

      <PosterWall
        locale={locale}
        activities={activities}
        schoolFilter={schoolFilter}
        onClearSchoolFilter={() => setSchoolFilter('')}
      />

      <SchoolCrestGallery
        locale={locale}
        schools={schools}
        activities={activities}
        activeSchool={activeSchool}
        onSelectSchool={setActiveSchool}
        onFilterWall={(schoolName) => {
          setSchoolFilter(schoolName);
          document.getElementById('activities')?.scrollIntoView({ behavior: 'smooth' });
        }}
        onLocateOnMap={(schoolId) => {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          window.setTimeout(() => heroRef.current?.showSchool(schoolId), 350);
        }}
        hasSchoolOnMap={(schoolId) => heroRef.current?.hasSchoolOnMap(schoolId) ?? false}
      />

      <section className="about-section" id="about" aria-label={c.aboutTitle}>
        <div className="content-wrap">
          <div className="section-head">
            <div className="section-head-left">
              <h2>{c.aboutTitle}</h2>
            </div>
          </div>
          <p className="about-lead">{c.aboutLead}</p>
          <div className="about-grid">
            <article className="about-block top-crimson">
              <div>
                <h3>{c.blueprintTitle}</h3>
                <p>{c.blueprintDesc}</p>
              </div>
              <div className="about-actions">
                <a className="scta-btn scta-btn-primary" href={libraryHref}>
                  {c.browseBlueprint}
                </a>
                <a
                  className="scta-btn scta-btn-secondary"
                  href={CONTRIBUTE_FORM}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {c.contributeBlueprint}
                </a>
              </div>
            </article>
            <article className="about-block top-sky">
              <div>
                <h3>{c.followTitle}</h3>
                <p>{c.followDesc}</p>
              </div>
              <div className="about-actions">
                <a
                  className="scta-btn scta-btn-secondary"
                  href={bilibili}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {c.bilibili}
                </a>
                <a
                  className="scta-btn scta-btn-secondary"
                  href={repository}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {c.github}
                </a>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="join-section" id="join" aria-label={c.joinTitle}>
        <div className="join-inner" id="contact">
          <div>
            <h2>{c.joinTitle}</h2>
            <p>{c.joinDesc}</p>
            <div className="join-qq-row">
              <span className="qq-badge">
                {c.joinBadge} <code>949959173</code>
              </span>
              <button className="copy-btn" type="button" onClick={copyMainQq}>
                {copiedMain ? c.copied : c.copyMainQq}
              </button>
            </div>
          </div>
          <div className="qr-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/scta-qrcode.png" alt={c.qrCaption} />
            <span>{c.qrCaption}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
