'use client';
import { useLocale, useTranslations } from 'next-intl';
import { getPathname } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
export default function RouteError({ reset }: { reset: () => void }) {
  const t = useTranslations('errors'),
    locale = useLocale() as Locale;
  return (
    <main className="wrap error-page" id="main">
      <a className="wordmark" href={getPathname({ locale, href: '/' })}>
        SCTA
      </a>
      <h1>{t('failed')}</h1>
      <button type="button" className="ink-button" onClick={reset}>
        {t('retry')}
      </button>
    </main>
  );
}
