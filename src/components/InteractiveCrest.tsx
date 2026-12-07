'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { getPathname } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';

interface Particle {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  rot: number;
  scale: number;
  shape: 'star' | 'diamond' | 'crystal' | 'ofuda';
  color: string;
}

interface InteractiveCrestProps {
  schoolId: string;
  src: string;
  alt: string;
  locale: Locale;
  className?: string;
  size: number;
}

const BADGE_ROUTE: Record<string, string> = {
  tongji: '/badges/tongji',
  fudan: '/badges/fudan',
  sjtu: '/badges/sjtuc',
};

const PALETTES: Record<string, { colors: string[]; shape: Particle['shape'] }> = {
  tongji: { colors: ['#56A0D3', '#8ED3FF', '#E6F6FF', '#FFB310'], shape: 'crystal' },
  fudan: { colors: ['#990033', '#E0436B', '#FBF9F4', '#FFB310'], shape: 'ofuda' },
  sjtu: { colors: ['#FFB310', '#FFE07D', '#E0436B', '#FBF9F4'], shape: 'star' },
  default: { colors: ['#E0436B', '#FFB310', '#56A0D3', '#FBF9F4'], shape: 'diamond' },
};

function getEasterCopy(schoolId: string, clicks: number, locale: Locale) {
  if (schoolId === 'tongji' && clicks >= 9) {
    return {
      text: locale === 'en' ? '⑨ Strongest!' : locale === 'ja' ? '⑨ さいきょう！' : '⑨ 最强！',
      badgeLabel:
        locale === 'en' ? 'Secret 3D Medal ↗' : locale === 'ja' ? '隠し 3D 徽章 ↗' : '隐藏 3D 徽章 ↗',
      badgeHref: BADGE_ROUTE.tongji,
    };
  }
  if (schoolId === 'fudan' && clicks >= 5) {
    return {
      text:
        locale === 'en'
          ? 'Fantasy Seal!'
          : locale === 'ja'
            ? '霊符「夢想封印」'
            : '灵符「梦想封印」',
      badgeLabel:
        locale === 'en' ? 'Secret 3D Medal ↗' : locale === 'ja' ? '隠し 3D 徽章 ↗' : '隐藏 3D 徽章 ↗',
      badgeHref: BADGE_ROUTE.fudan,
    };
  }
  if (schoolId === 'sjtu' && clicks >= 5) {
    return {
      text:
        locale === 'en'
          ? 'Native God "Moriya"!'
          : locale === 'ja'
            ? '土着神「洩矢神」'
            : '土着神「泄矢神」',
      badgeLabel:
        locale === 'en' ? 'Secret 3D Medal ↗' : locale === 'ja' ? '隠し 3D 徽章 ↗' : '隐藏 3D 徽章 ↗',
      badgeHref: BADGE_ROUTE.sjtu,
    };
  }
  if (clicks >= 9) {
    return {
      text:
        locale === 'en'
          ? 'Full Power!'
          : locale === 'ja'
            ? 'フルパワー！'
            : 'Full Power!',
    };
  }
  if (clicks >= 5) {
    return {
      text:
        locale === 'en'
          ? 'Spell Card!'
          : locale === 'ja'
            ? 'スペルカード発動！'
            : '弹幕共鸣！',
    };
  }
  return null;
}

function ParticleGlyph({ shape, color }: { shape: Particle['shape']; color: string }) {
  if (shape === 'crystal') {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path
          d="M7 0.8V13.2M1.6 3.9L12.4 10.1M12.4 3.9L1.6 10.1"
          stroke={color}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (shape === 'ofuda') {
    return (
      <svg width="10" height="15" viewBox="0 0 10 15" aria-hidden="true">
        <rect x="1" y="1" width="8" height="13" fill="#FBF9F4" stroke={color} strokeWidth="1.4" />
        <path d="M5 3.5V11.5M3 6H7" stroke={color} strokeWidth="1.3" />
      </svg>
    );
  }
  if (shape === 'star') {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <path
          d="M7 0.7L8.75 4.95L13.3 5.35L9.85 8.35L10.9 12.8L7 10.45L3.1 12.8L4.15 8.35L0.7 5.35L5.25 4.95Z"
          fill={color}
        />
      </svg>
    );
  }
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M6 0.6L11.4 6L6 11.4L0.6 6Z" fill={color} />
    </svg>
  );
}

/**
 * Tactile spring-physics university crest with Q-elastic squash-and-stretch
 * and hidden Touhou Spell Card Easter eggs on repeated pokes.
 */
export default function InteractiveCrest({
  schoolId,
  src,
  alt,
  locale,
  className = '',
  size,
}: InteractiveCrestProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  // Real damped harmonic oscillator state: sx, sy (scale), rot (deg), tiltX/Y (3D hover)
  const phys = useRef({
    sx: 1,
    sy: 1,
    rot: 0,
    vsx: 0,
    vsy: 0,
    vrot: 0,
    tx: 0,
    ty: 0,
    tTargetX: 0,
    tTargetY: 0,
    pressed: false,
    raf: 0,
    last: 0,
  });

  const pidRef = useRef(1);
  const comboTimerRef = useRef<number>(0);
  const [clicks, setClicks] = useState(0);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [whisper, setWhisper] = useState<{
    text: string;
    badgeLabel?: string;
    badgeHref?: string;
  } | null>(null);

  useEffect(() => {
    setClicks(0);
    setWhisper(null);
    setParticles([]);
  }, [schoolId]);

  useEffect(() => {
    const state = phys.current;
    return () => {
      if (state.raf) cancelAnimationFrame(state.raf);
      window.clearTimeout(comboTimerRef.current);
    };
  }, []);

  function startLoop() {
    const p = phys.current;
    if (p.raf) return;
    p.last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - p.last) / 1000));
      p.last = now;

      // Target scale: squishy mochi press while held, 1.0 when released
      const targetSx = p.pressed ? 1.13 : 1;
      const targetSy = p.pressed ? 0.85 : 1;

      // Spring constants: bouncy low-damping jelly feel (stiffness 340, damping 11.5)
      const k = 340;
      const d = 11.5;
      p.vsx += ((targetSx - p.sx) * k - p.vsx * d) * dt;
      p.vsy += ((targetSy - p.sy) * k - p.vsy * d) * dt;
      p.sx += p.vsx * dt;
      p.sy += p.vsy * dt;

      // Rotational spring back to nearest multiple of 360 (so 360° celebratory spin settles smoothly)
      const kR = 210;
      const dR = 11;
      p.vrot += ((0 - p.rot) * kR - p.vrot * dR) * dt;
      p.rot += p.vrot * dt;

      // Smooth 3D magnetic hover tilt
      const tiltStep = 1 - Math.exp(-dt * 12);
      p.tx += (p.tTargetX - p.tx) * tiltStep;
      p.ty += (p.tTargetY - p.ty) * tiltStep;

      if (imgRef.current) {
        imgRef.current.style.transform =
          `perspective(620px) rotateX(${p.tx.toFixed(2)}deg) rotateY(${p.ty.toFixed(2)}deg) ` +
          `rotate(${p.rot.toFixed(2)}deg) scale(${p.sx.toFixed(4)}, ${p.sy.toFixed(4)})`;
      }

      const settled =
        !p.pressed &&
        Math.abs(p.sx - 1) < 0.0008 &&
        Math.abs(p.sy - 1) < 0.0008 &&
        Math.abs(p.vsx) < 0.004 &&
        Math.abs(p.vsy) < 0.004 &&
        Math.abs(p.rot) < 0.08 &&
        Math.abs(p.vrot) < 0.25 &&
        Math.abs(p.tx - p.tTargetX) < 0.05 &&
        Math.abs(p.ty - p.tTargetY) < 0.05;

      if (settled) {
        p.sx = 1;
        p.sy = 1;
        p.rot = 0;
        p.vsx = 0;
        p.vsy = 0;
        p.vrot = 0;
        p.raf = 0;
        if (imgRef.current && p.tTargetX === 0 && p.tTargetY === 0) {
          imgRef.current.style.transform = '';
        }
        return;
      }
      p.raf = requestAnimationFrame(step);
    };

    p.raf = requestAnimationFrame(step);
  }

  function spawnParticles(ox: number, oy: number, count: number, ring = false) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const theme = PALETTES[schoolId] || PALETTES.default;
    const batch: Particle[] = [];
    const baseAngle = Math.random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const ang = ring
        ? baseAngle + (i / count) * Math.PI * 2
        : baseAngle + (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const dist = ring ? size * 0.58 + Math.random() * 26 : 34 + Math.random() * 44;
      batch.push({
        id: pidRef.current++,
        x: ox,
        y: oy,
        dx: Math.cos(ang) * dist,
        dy: Math.sin(ang) * dist,
        rot: (Math.random() - 0.5) * 260,
        scale: ring ? 0.9 + Math.random() * 0.45 : 0.7 + Math.random() * 0.4,
        shape: theme.shape,
        color: theme.colors[i % theme.colors.length],
      });
    }
    const ids = new Set(batch.map((b) => b.id));
    setParticles((prev) => [...prev.slice(-28), ...batch]);
    window.setTimeout(() => {
      setParticles((prev) => prev.filter((item) => !ids.has(item.id)));
    }, 760);
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    phys.current.tTargetX = -ny * 9;
    phys.current.tTargetY = nx * 9;
    startLoop();
  }

  function handlePointerLeave() {
    phys.current.pressed = false;
    phys.current.tTargetX = 0;
    phys.current.tTargetY = 0;
    startLoop();
  }

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const rect = wrapRef.current?.getBoundingClientRect();
    const nx = rect ? ((e.clientX - rect.left) / rect.width) * 2 - 1 : 0;
    phys.current.pressed = true;
    phys.current.vsx += 1.6;
    phys.current.vsy -= 1.8;
    phys.current.vrot += nx * 42;
    startLoop();
  }

  function handlePointerUp(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rect = wrapRef.current?.getBoundingClientRect();
    const ox = rect ? e.clientX - rect.left : size / 2;
    const oy = rect ? e.clientY - rect.top : size / 2;
    const nx = rect ? (ox / rect.width) * 2 - 1 : 0;

    const next = clicks + 1;
    setClicks(next);

    const isCirnoNine = schoolId === 'tongji' && next === 9;
    const isSpellBurst = next === 5 || next === 9 || (next > 9 && next % 5 === 0);

    if (!reduce) {
      const p = phys.current;
      p.pressed = false;
      // Juicy Q-elastic out-of-phase squash-stretch release impulse
      const boost = Math.min(1.55, 1 + next * 0.08);
      p.vsx -= 3.8 * boost;
      p.vsy += 4.3 * boost;
      p.vrot += (nx >= 0 ? -1 : 1) * (115 + Math.random() * 55);

      if (isSpellBurst) {
        // Trigger a full smooth 360° celebratory spin via rotational offset!
        p.rot += isCirnoNine ? -720 : -360;
        p.vsx += 2.2;
        p.vsy += 2.2;
      }
      startLoop();
    }

    spawnParticles(
      isSpellBurst ? size / 2 : ox,
      isSpellBurst ? size / 2 : oy,
      isCirnoNine ? 18 : isSpellBurst ? 12 : 5,
      isSpellBurst,
    );

    const copy = getEasterCopy(schoolId, next, locale);
    if (copy && (isSpellBurst || (schoolId === 'tongji' && next >= 9))) {
      setWhisper(copy);
    }

    window.clearTimeout(comboTimerRef.current);
    comboTimerRef.current = window.setTimeout(() => {
      setClicks(0);
    }, 6500);
  }

  return (
    <div className="icrest-root">
      <div
        ref={wrapRef}
        className="icrest-stage"
        style={{ width: size, height: size }}
        role="button"
        tabIndex={0}
        aria-label={alt}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            const fake = {
              button: 0,
              clientX: (wrapRef.current?.getBoundingClientRect().left ?? 0) + size / 2,
              clientY: (wrapRef.current?.getBoundingClientRect().top ?? 0) + size / 2,
            } as PointerEvent<HTMLDivElement>;
            handlePointerUp(fake);
          }
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={imgRef} src={src} alt={alt} className={`icrest-img ${className}`} draggable={false} />

        <div className="icrest-burst" aria-hidden="true">
          {particles.map((pt) => (
            <span
              key={pt.id}
              className="icrest-particle"
              style={
                {
                  left: `${pt.x}px`,
                  top: `${pt.y}px`,
                  '--dx': `${pt.dx.toFixed(1)}px`,
                  '--dy': `${pt.dy.toFixed(1)}px`,
                  '--rot': `${pt.rot.toFixed(0)}deg`,
                  '--sc': pt.scale.toFixed(2),
                } as React.CSSProperties
              }
            >
              <ParticleGlyph shape={pt.shape} color={pt.color} />
            </span>
          ))}
        </div>
      </div>

      {whisper && (
        <div className="icrest-whisper" aria-live="polite">
          <span className="icrest-whisper-text">{whisper.text}</span>
          {whisper.badgeHref && whisper.badgeLabel && (
            <a
              className="icrest-whisper-link"
              href={getPathname({ locale, href: whisper.badgeHref })}
            >
              {whisper.badgeLabel}
            </a>
          )}
        </div>
      )}
    </div>
  );
}
