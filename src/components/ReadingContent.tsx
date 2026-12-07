'use client';

import { useState, type MouseEvent } from 'react';
import type { Locale } from '@/i18n/routing';
import ImageLightbox, { type LightboxImageItem } from './ImageLightbox';

interface ReadingContentProps {
  html: string;
  contentLocale: string;
  locale: Locale;
  className?: string;
}

const IMAGE_HREF_RE = /\.(?:webp|png|jpe?g|avif|gif|svg)(?:[?#].*)?$/i;

/**
 * Renders activity Markdown HTML and intercepts clicks on inline images
 * so they open in the unified site-wide ImageLightbox instead of raw tabs.
 */
export default function ReadingContent({
  html,
  contentLocale,
  locale,
  className = 'reading detail-reading',
}: ReadingContentProps) {
  const [active, setActive] = useState<LightboxImageItem | null>(null);

  function handleClick(e: MouseEvent<HTMLDivElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const img = target.closest('img');
    if (!img) return;

    const anchor = img.closest('a');
    let src = img.currentSrc || img.getAttribute('src') || '';
    if (anchor) {
      const href = anchor.getAttribute('href') || '';
      if (href && IMAGE_HREF_RE.test(href)) {
        src = href;
      } else if (href) {
        // Image wrapped in a non-image hyperlink (e.g. external website): keep navigation
        return;
      }
    }
    if (!src) return;

    e.preventDefault();
    setActive({
      src,
      alt: img.getAttribute('alt') || '',
      width: img.naturalWidth || undefined,
      height: img.naturalHeight || undefined,
    });
  }

  return (
    <>
      <div
        className={className}
        lang={contentLocale}
        onClick={handleClick}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <ImageLightbox image={active} locale={locale} onClose={() => setActive(null)} />
    </>
  );
}
