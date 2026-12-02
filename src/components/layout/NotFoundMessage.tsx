import SitePage from './SitePage';
import { getLocale } from 'next-intl/server';
import { editorial } from '@/i18n/editorial';
import { getPathname } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
export default async function NotFoundMessage() {
  const locale = (await getLocale()) as Locale,
    t = editorial[locale];
  return (
    <SitePage locale={locale} path="/">
      <section className="wrap error-page">
        <p>404</p>
        <h1>{t.notFound}</h1>
        <p>{t.notFoundHint}</p>
        <nav className="link-line">
          <a href={getPathname({ locale, href: '/activities' })}>{t.archive}</a>
          <a href={getPathname({ locale, href: '/' })}>{t.home}</a>
        </nav>
      </section>
    </SitePage>
  );
}
