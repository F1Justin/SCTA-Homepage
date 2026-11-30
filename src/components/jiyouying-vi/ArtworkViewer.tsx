'use client';

import Image from 'next/image';
import { useRef, useState, type MouseEvent } from 'react';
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
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  function showArtwork(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !dialog.current?.showModal) return;
    event.preventDefault();
    dialog.current.showModal();
    setOpen(true);
  }

  return (
    <>
      <a ref={trigger} href={original} className={styles.artworkLink} onClick={showArtwork}>
        <div className={[styles.artworkThumb, treatment].filter(Boolean).join(' ')}>
          <Image src={thumbnail} alt="" width={thumbnailWidth} height={thumbnailHeight} sizes={sizes} />
        </div>
        <span className={styles.artworkLabel}>
          {title}
          <span className={styles.enlarge} aria-hidden="true">+</span>
        </span>
      </a>

      <dialog
        ref={dialog}
        aria-label={title}
        className={styles.artworkDialog}
        onClose={() => {
          setOpen(false);
          trigger.current?.focus({ preventScroll: true });
        }}
      >
        <div className={styles.dialogBar}>
          <button type="button" onClick={() => dialog.current?.close()}>{close}</button>
          <a href={original} target="_blank" rel="noreferrer">{openOriginal}</a>
        </div>
        {open ? (
          <div className={styles.zoomScroll} tabIndex={0} role="region" aria-label={title}>
            <Image src={original} alt={title} width={originalWidth} height={originalHeight} unoptimized />
          </div>
        ) : null}
      </dialog>
    </>
  );
}
