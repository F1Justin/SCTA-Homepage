'use client';

import Image from 'next/image';
import { useRef, useState, type MouseEvent } from 'react';
import ImageLightbox from '@/components/ImageLightbox';
import styles from './jiyouying-vi.module.css';

interface ArtworkViewerProps {
  title: string;
  thumbnail: string;
  thumbnailWidth: number;
  thumbnailHeight: number;
  original: string;
  originalWidth: number;
  originalHeight: number;
  sizes: string;
  treatment?: string;
  openOriginal: string;
  close: string;
}

export default function ArtworkViewer({
  title,
  thumbnail,
  thumbnailWidth,
  thumbnailHeight,
  original,
  originalWidth,
  originalHeight,
  sizes,
  treatment,
  openOriginal,
  close,
}: ArtworkViewerProps) {
  const trigger = useRef<HTMLAnchorElement>(null);
  const [open, setOpen] = useState(false);

  function showArtwork(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    setOpen(true);
  }

  return (
    <>
      <a ref={trigger} href={original} className={styles.artworkLink} onClick={showArtwork}>
        <div className={[styles.artworkThumb, treatment].filter(Boolean).join(' ')}>
          <Image
            src={thumbnail}
            alt=""
            width={thumbnailWidth}
            height={thumbnailHeight}
            sizes={sizes}
            unoptimized
          />
        </div>
        <span className={styles.artworkLabel}>
          {title}
          <span className={styles.enlarge} aria-hidden="true">+</span>
        </span>
      </a>

      <ImageLightbox
        image={open ? { src: original, alt: title, width: originalWidth, height: originalHeight } : null}
        closeLabel={close}
        openOriginalLabel={openOriginal}
        onClose={() => {
          setOpen(false);
          trigger.current?.focus({ preventScroll: true });
        }}
      />
    </>
  );
}
