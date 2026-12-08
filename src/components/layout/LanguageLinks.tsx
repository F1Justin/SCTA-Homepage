'use client';
import { useEffect, useState } from 'react';
import type { Locale } from '@/i18n/routing';
import names from '@/i18n/language-names.json';

export default function LanguageLinks({
  links,
  locale,
  label,
  search,
}: {
  links: { locale: Locale; href: string }[];
  locale: Locale;
  label: string;
  search: string;
}) {
  const [fragment, setFragment] = useState('');
  useEffect(() => {
    const update = () => setFragment(window.location.hash);
    update();
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, [links]);
  return (
    <nav className="languages" aria-label={label}>
      {links.map((link) => (
        <a
          key={link.locale}
          href={link.href + search + fragment}
          onClick={(event) => {
            event.currentTarget.href = link.href + location.search + location.hash;
          }}
          lang={link.locale}
          hrefLang={link.locale}
          aria-current={locale === link.locale ? 'true' : undefined}
          aria-label={names[link.locale].short + ' ' + names[link.locale].name}
        >
          {names[link.locale].short}
        </a>
      ))}
    </nav>
  );
}
