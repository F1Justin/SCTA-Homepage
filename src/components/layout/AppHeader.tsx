import { getPathname } from '@/i18n/navigation';
import { routing, type Locale } from '@/i18n/routing';
import { editorial } from '@/i18n/editorial';
import LanguageLinks from './LanguageLinks';
import SctaLogo from './SctaLogo';

const navText = {
  zh: ['活动', '成员社团', '活动方案库', '关于我们'],
  en: ['Events', 'Circles', 'Guides', 'About'],
  ja: ['活動', 'サークル', '企画集', '連合会'],
};
const brandText = {
  zh: '上海高校东方联合会',
  en: 'Shanghai Collegiate Touhou Association',
  ja: '上海高校東方連合会',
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
          aria-label={brand + ' - ' + t.home}
        >
          <SctaLogo className="site-brand-svg" />
          <span className="visually-hidden">{brand}</span>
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
