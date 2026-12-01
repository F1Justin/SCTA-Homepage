'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';
import type { ActivityPoster } from '@/types/content';

interface PosterViewerProps {
  poster: ActivityPoster;
  alt: string;
  sizes: string;
  viewOriginalLabel: string;
  openOriginalLabel: string;
  closeLabel: string;
}

export default function PosterViewer({
  poster,
  alt,
  sizes,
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
        className="group relative block w-full overflow-hidden rounded-xl border border-gray-200/80 dark:border-gray-700/80 bg-gray-50 dark:bg-gray-800 shadow-sm hover:shadow-md transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red"
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
          if (!dialog.current?.showModal) return;
          event.preventDefault();
          setOpen(true);
          dialog.current.showModal();
        }}
      >
        <Image
          src={poster.src}
          alt={alt}
          width={poster.width}
          height={poster.height}
          unoptimized={poster.unoptimized}
          sizes={sizes}
          className="w-full h-auto object-contain transition-transform duration-300 group-hover:scale-[1.015]"
          priority
        />
        <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-gray-900/75 px-3 py-1.5 text-xs font-medium text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity backdrop-blur-sm">
          <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M11 8v6m-3-3h6m5 0a8 8 0 11-16 0 8 8 0 0116 0z" />
          </svg>
          {viewOriginalLabel}
        </span>
      </a>

      <dialog
        ref={dialog}
        aria-label={alt}
        className="fixed inset-0 m-auto w-[min(calc(100%-24px),920px)] max-w-none max-h-[min(calc(100dvh-24px),960px)] p-0 border-0 rounded-xl bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 shadow-2xl backdrop:bg-gray-950/80 open:flex open:flex-col"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
        onClose={() => {
          setOpen(false);
          trigger.current?.focus({ preventScroll: true });
        }}
      >
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-gray-200 dark:border-gray-700">
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="inline-flex items-center min-h-[40px] px-3 rounded-lg text-sm font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            {closeLabel}
          </button>
          <a
            href={poster.src}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center min-h-[40px] px-3 rounded-lg text-sm font-semibold text-brand-red dark:text-red-400 hover:underline underline-offset-4"
          >
            {openOriginalLabel}
          </a>
        </div>
        {open ? (
          <div className="min-h-0 overflow-auto p-3 sm:p-4 bg-gray-50 dark:bg-gray-950/60" tabIndex={0} role="region" aria-label={alt}>
            <Image
              src={poster.src}
              alt={alt}
              width={poster.width}
              height={poster.height}
              unoptimized
              className="block w-full max-w-full h-auto mx-auto rounded-lg"
            />
          </div>
        ) : null}
      </dialog>
    </>
  );
}
