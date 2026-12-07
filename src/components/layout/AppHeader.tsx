import Image from 'next/image';
import { getPathname } from '@/i18n/navigation';
import { routing, type Locale } from '@/i18n/routing';
import { editorial } from '@/i18n/editorial';
import LanguageLinks from './LanguageLinks';

const navText = {
  zh: ['活动', '成员社团', '活动方案库', '关于我们'],
  en: ['Events', 'Circles', 'Guides', 'About'],
  ja: ['活動', 'サークル', '企画集', '連合会'],
};
const brandText = {
  zh: { main: '上海高校东方联合会', sub: 'Shanghai Collegiate Touhou Association' },
  en: { main: 'SCTA', sub: 'Shanghai Collegiate Touhou Association' },
  ja: { main: '上海高校東方連合会', sub: 'Shanghai Collegiate Touhou Association' },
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
  const brand = brandText[locale];
  const links = routing.locales.map((l) => ({
    locale: l,
    href: getPathname({ locale: l, href: path }),
  }));
  const joinHref = path === '/' ? '#join' : getPathname({ locale, href: '/about' }) + '#contact';
  return (
    <header className="site-header" id="top">
      <a className="skip" href="#main">
        {t.skip}
      </a>
      <div className="site-header-inner">
        <a
          href={getPathname({ locale, href: '/' })}
          className="site-brand"
          aria-label={brand.main + ' - ' + t.home}
        >
          <Image
            src="/Logos/submark_1栅格版彩色带边距.png"
            alt=""
            width={40}
            height={40}
            className="site-brand-mark"
            unoptimized
          />
          <span className="site-brand-text">
            <span className="site-brand-zh">{brand.main}</span>
            <span className="site-brand-en">{brand.sub}</span>
          </span>
        </a>
        <div className="site-header-right">
          <nav className="site-nav" aria-label={t.navigation}>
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
          <a className="site-nav-cta" href={joinHref}>
            {t.join}
          </a>
        </div>
      </div>
    </header>
  );
}
