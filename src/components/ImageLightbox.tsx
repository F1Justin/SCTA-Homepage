'use client';

import { useEffect, useRef, useState } from 'react';
import type { Locale } from '@/i18n/routing';

export interface LightboxImageItem {
  src: string;
  alt: string;
  width?: number;
  height?: number;
}

const lightboxLabels = {
  zh: { close: '关闭', openOriginal: '打开原图', zoomIn: '放大原寸', zoomOut: '适应窗口' },
  en: { close: 'Close', openOriginal: 'Original', zoomIn: 'Actual size', zoomOut: 'Fit view' },
  ja: { close: '閉じる', openOriginal: '原寸画像', zoomIn: '原寸表示', zoomOut: '画面に合わせる' },
};

interface ImageLightboxProps {
  image: LightboxImageItem | null;
  locale?: Locale;
  closeLabel?: string;
  openOriginalLabel?: string;
  onClose: () => void;
}

/**
 * Single site-wide exhibition lightbox used across activity posters,
 * article body images, announcement photos, and Jiyouying VI artwork.
 */
export default function ImageLightbox({
  image,
  locale = 'zh',
  closeLabel,
  openOriginalLabel,
  onClose,
}: ImageLightboxProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [zoomed, setZoomed] = useState(false);
  const labels = lightboxLabels[locale];

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (image) {
      setZoomed(false);
      if (!dlg.open && dlg.showModal) {
        dlg.showModal();
      }
    } else if (dlg.open) {
      dlg.close();
    }
  }, [image]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={image?.alt || labels.openOriginal}
      className="scta-lightbox"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        setZoomed(false);
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      {image ? (
        <div
          className="scta-lightbox-shell"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <div className="scta-lightbox-bar">
            {image.alt ? <span className="scta-lightbox-title">{image.alt}</span> : <span />}
            <div className="scta-lightbox-actions">
              <button
                type="button"
                className="scta-lightbox-btn"
                onClick={() => setZoomed((z) => !z)}
              >
                {zoomed ? labels.zoomOut : labels.zoomIn}
              </button>
              <a
                href={image.src}
                target="_blank"
                rel="noreferrer"
                className="scta-lightbox-btn"
              >
                {openOriginalLabel || labels.openOriginal} ↗
              </a>
              <button
                type="button"
                className="scta-lightbox-btn is-close"
                onClick={onClose}
                aria-label={closeLabel || labels.close}
              >
                {closeLabel || labels.close}
              </button>
            </div>
          </div>

          <div
            className={`scta-lightbox-stage${zoomed ? ' is-zoomed' : ''}`}
            onClick={(e) => {
              if (e.target === e.currentTarget) onClose();
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.src}
              alt={image.alt}
              width={image.width}
              height={image.height}
              className={`scta-lightbox-img${zoomed ? ' is-zoomed' : ''}`}
              onClick={() => setZoomed((z) => !z)}
            />
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
