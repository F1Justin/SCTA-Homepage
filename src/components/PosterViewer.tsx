'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';
import type { Locale } from '@/i18n/routing';
import type { ActivityPoster } from '@/types/content';
import ImageLightbox from './ImageLightbox';

interface PosterViewerProps {
  poster: ActivityPoster;
  alt: string;
  locale?: Locale;
  openOriginalLabel: string;
  closeLabel: string;
}

export default function PosterViewer({
  poster,
  alt,
  locale = 'zh',
  openOriginalLabel,
  closeLabel,
}: PosterViewerProps) {
  const trigger = useRef<HTMLAnchorElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <>
      <a
        ref={trigger}
        href={poster.src}
        target="_blank"
        rel="noreferrer"
        aria-haspopup="dialog"
        aria-label={alt}
        className="poster-viewer-trigger"
        onClick={(event) => {
          if (
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            event.button !== 0
          ) {
            return;
          }
          event.preventDefault();
          setOpen(true);
        }}
      >
        <div
          className="poster-viewer-frame"
          style={{ aspectRatio: `${poster.width} / ${poster.height}` }}
        >
          <Image
            src={poster.src}
            alt={alt}
            width={poster.width}
            height={poster.height}
            unoptimized
            className="poster-viewer-img"
            priority
          />
        </div>
      </a>

      <ImageLightbox
        image={open ? { src: poster.src, alt, width: poster.width, height: poster.height } : null}
        locale={locale}
        closeLabel={closeLabel}
        openOriginalLabel={openOriginalLabel}
        onClose={() => {
          setOpen(false);
          trigger.current?.focus({ preventScroll: true });
        }}
      />
    </>
  );
}
