import Image from 'next/image';
import { getPathname } from '@/i18n/navigation';
import { editorial, bilibili, repository } from '@/i18n/editorial';
import type { Locale } from '@/i18n/routing';

const footerCopy = {
  zh: {
    title: '上海高校东方联合会',
    tagline: '连接上海各高校东方Project爱好者，共同交流创作与游戏乐趣。',
    linksHead: '快速链接',
    contactHead: '联系我们',
    qqLine: 'QQ 群：949959173',
    biliLabel: 'B 站：上海高校东方联合会 ↗',
    ghLabel: 'GitHub：SCTA-Homepage ↗',
    copyright: '© 2026 上海高校东方联合会. 保留所有权利.',
  },
  en: {
    title: 'Shanghai Collegiate Touhou Association',
    tagline: 'Connecting university Touhou Project fans across Shanghai for gatherings, live shows, and doujin creation.',
    linksHead: 'Quick links',
    contactHead: 'Contact',
    qqLine: 'QQ Group: 949959173',
    biliLabel: 'Bilibili ↗',
    ghLabel: 'GitHub: SCTA-Homepage ↗',
    copyright: '© 2026 Shanghai Collegiate Touhou Association.',
  },
  ja: {
    title: '上海高校東方連合会',
    tagline: '上海各大学の東方Project愛好者をつなぎ、例会・ライブ・同人創作の交流を広げています。',
    linksHead: 'クイックリンク',
    contactHead: '連絡先',
    qqLine: 'QQ グループ：949959173',
    biliLabel: 'Bilibili ↗',
    ghLabel: 'GitHub：SCTA-Homepage ↗',
    copyright: '© 2026 上海高校東方連合会',
  },
};

export default function AppFooter({ locale }: { locale: Locale }) {
  const t = editorial[locale];
  const f = footerCopy[locale];
  const href = (p: string) => getPathname({ locale, href: p });
  return (
    <footer className="site-colophon">
      <div className="tri-lintel" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="site-colophon-inner">
        <div>
          <div className="site-colophon-brand">
            <Image
              src="/Logos/submark_1栅格版彩色带边距.png"
              alt=""
              width={50}
              height={50}
              className="site-colophon-logo"
              unoptimized
            />
            <div>
              <h3>{f.title}</h3>
              <div className="site-colophon-en">Shanghai Collegiate Touhou Association</div>
            </div>
          </div>
          <p>{f.tagline}</p>
        </div>
        <div>
          <h4>{f.linksHead}</h4>
          <ul className="site-colophon-links">
            <li><a href={href('/')}>{t.home}</a></li>
            <li><a href={href('/activities')}>{t.archive}</a></li>
            <li><a href={href('/schools')}>{t.schools}</a></li>
            <li><a href={href('/activities-library')}>{t.library}</a></li>
            <li><a href={href('/about')}>{t.about}</a></li>
          </ul>
        </div>
        <div>
          <h4>{f.contactHead}</h4>
          <ul className="site-colophon-links">
            <li>{f.qqLine}</li>
            <li><a href={bilibili} target="_blank" rel="noopener noreferrer">{f.biliLabel}</a></li>
            <li><a href={repository} target="_blank" rel="noopener noreferrer">{f.ghLabel}</a></li>
          </ul>
        </div>
      </div>
      <div className="site-colophon-bottom">
        <span>{f.copyright}</span>
        <a href="#top">{t.toTop}</a>
      </div>
    </footer>
  );
}
