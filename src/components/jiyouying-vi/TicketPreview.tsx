'use client';

import { useState } from 'react';
import styles from './jiyouying-vi.module.css';

export default function TicketPreview({ src, toggle, hint, title }: {
  src: string;
  toggle: string;
  hint: string;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details className={styles.ticketEmbed} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{toggle}</summary>
      <p className={styles.ticketEmbedHint}>{hint}</p>
      {open && <iframe className={styles.ticketFrame} src={src} title={title} referrerPolicy="no-referrer" sandbox="" />}
      <noscript><a href={src}>{title}</a></noscript>
    </details>
  );
}
