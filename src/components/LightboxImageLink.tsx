'use client';

import Image from 'next/image';
import { useState, type MouseEvent } from 'react';
import type { Locale } from '@/i18n/routing';
import ImageLightbox from './ImageLightbox';

interface LightboxImageLinkProps {
  src: string;
  originalSrc?: string;
  width: number;
  height: number;
  alt: string;
  locale: Locale;
}

export default function LightboxImageLink({
  src,
  originalSrc,
  width,
  height,
  alt,
  locale,
}: LightboxImageLinkProps) {
  const [open, setOpen] = useState(false);
  const fullSrc = originalSrc ?? src;

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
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
  }

  return (
    <>
      <a href={fullSrc} target="_blank" rel="noreferrer" className="scta-img-trigger" onClick={onClick}>
        <Image src={src} width={width} height={height} alt={alt} unoptimized />
      </a>
      <ImageLightbox
        image={open ? { src: fullSrc, alt, width, height } : null}
        locale={locale}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
