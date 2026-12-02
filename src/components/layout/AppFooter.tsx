import { getPathname } from '@/i18n/navigation';
import { editorial, bilibili, repository } from '@/i18n/editorial';
import type { Locale } from '@/i18n/routing';
export default function AppFooter({ locale }: { locale: Locale }) {
  const t = editorial[locale];
  return (
    <footer className="colophon">
      <div className="wrap footer-row">
        <div>
          <a href={getPathname({ locale, href: '/' })} className="wordmark">
            SCTA
          </a>
          <p>© {t.rights}</p>
        </div>
        <nav aria-label={t.contact}>
          <a href={getPathname({ locale, href: '/about' }) + '#contact'}>{t.join}</a>
          <a href={bilibili}>{t.video}</a>
          <a href={repository}>GitHub</a>
        </nav>
        <a href="#top">{t.toTop}</a>
      </div>
    </footer>
  );
}
