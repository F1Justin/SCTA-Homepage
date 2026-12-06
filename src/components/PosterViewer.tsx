'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';
import type { ActivityPoster } from '@/types/content';

interface PosterViewerProps {
  poster: ActivityPoster;
  alt: string;
  preview?: string;
  viewOriginalLabel: string;
  openOriginalLabel: string;
  closeLabel: string;
}

export default function PosterViewer({
  poster,
  alt,
  preview,
  viewOriginalLabel,
  openOriginalLabel,
  closeLabel,
}: PosterViewerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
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
          if (!dialog.current?.showModal) return;
          event.preventDefault();
          setOpen(true);
          dialog.current.showModal();
        }}
      >
        <div
          className="poster-viewer-frame"
          style={{ aspectRatio: `${poster.width} / ${poster.height}` }}
        >
          <Image
            src={preview ?? poster.src}
            alt={alt}
            width={poster.width}
            height={poster.height}
            unoptimized
            className="poster-viewer-img"
            priority
          />
        </div>
        <span className="poster-viewer-caption">{viewOriginalLabel}</span>
      </a>

      <dialog
        ref={dialog}
        aria-label={alt}
        className="poster-viewer-dialog"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
        onClose={() => {
          setOpen(false);
          trigger.current?.focus({ preventScroll: true });
        }}
      >
        <div className="poster-viewer-bar">
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="poster-viewer-close"
          >
            {closeLabel}
          </button>
          <a
            href={poster.src}
            target="_blank"
            rel="noreferrer"
            className="poster-viewer-open"
          >
            {openOriginalLabel} ↗
          </a>
        </div>
        {open ? (
          <div
            className="poster-viewer-stage"
            tabIndex={0}
            role="region"
            aria-label={alt}
          >
            <Image
              src={poster.src}
              alt={alt}
              width={poster.width}
              height={poster.height}
              unoptimized
              className="poster-viewer-full"
            />
          </div>
        ) : null}
      </dialog>
    </>
  );
}
