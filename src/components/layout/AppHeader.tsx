import Image from 'next/image';
import { getPathname } from '@/i18n/navigation';
import { routing, type Locale } from '@/i18n/routing';
import { editorial } from '@/i18n/editorial';
import LanguageLinks from './LanguageLinks';

const navText = {
  zh: ['活动档案', '成员社团', '活动方案', '关于'],
  en: ['Events', 'Circles', 'Guides', 'About'],
  ja: ['イベント記録', 'サークル', '企画集', '連合会'],
};
const navPaths = ['/activities', '/schools', '/activities-library', '/about'];
export default function AppHeader({
  locale,
  path,
  search = '',
}: {
  locale: Locale;
  path: string;
  search?: string;
}) {
  const t = editorial[locale];
  const links = routing.locales.map((l) => ({
    locale: l,
    href: getPathname({ locale: l, href: path }),
  }));
  return (
    <header className="mast" id="top">
      <a className="skip" href="#main">
        {t.skip}
      </a>
      <div className="wrap mast-inner">
        <a
          href={getPathname({ locale, href: '/' })}
          className="wordmark institution-mark"
          aria-label={'SCTA · ' + t.home}
        >
          <Image src="/icons/scta-mark.webp" alt="" width={37} height={50} unoptimized />
          <span aria-hidden="true">SCTA</span>
        </a>
        <nav className="global-nav" aria-label={t.navigation}>
          {navPaths.map((href, i) => (
            <a
              key={href}
              href={getPathname({ locale, href })}
              aria-current={
                path === href ? 'page' : path.startsWith(href + '/') ? 'location' : undefined
              }
            >
              {navText[locale][i]}
            </a>
          ))}
        </nav>
        <LanguageLinks links={links} locale={locale} label={t.language} search={search} />
      </div>
    </header>
  );
}
