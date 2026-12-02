import Image from 'next/image';
import SitePage from '@/components/layout/SitePage';
import { getPathname } from '@/i18n/navigation';
import { setRouteLocale, type LocaleParams } from '@/i18n/route-locale';
import { editorial, guideForm, repository, bilibili } from '@/i18n/editorial';
import { pageMetadata } from '@/i18n/metadata';
import { Breadcrumbs } from '@/components/editorial/Metadata';
export async function generateMetadata({ params }: { params: LocaleParams }) {
  const locale = setRouteLocale((await params).locale),
    t = editorial[locale];
  return pageMetadata(locale, '/about', { title: t.about, description: t.aboutIntro });
}
export default async function About({ params }: { params: LocaleParams }) {
  const locale = setRouteLocale((await params).locale),
    t = editorial[locale],
    href = (p: string) => getPathname({ locale, href: p });
  return (
    <SitePage locale={locale} path="/about">
      <div className="wrap inner-page about">
        <Breadcrumbs locale={locale} trail={[[t.about, '/about']]} />
        <header className="institution">
          <div>
            <h1>{t.about}</h1>
            <p className="standfirst">{t.aboutIntro}</p>
          </div>
          <Image
            unoptimized
            src="/Logos/submark_2栅格版无边距.png"
            width="800"
            height="800"
            alt="SCTA"
          />
        </header>
        <section className="split-section">
          <h2>{t.aboutProject}</h2>
          <div>
            <p>{t.projectBody}</p>
            <p><a className="under" href={href('/activities/'+encodeURIComponent('live-东方光华语-01'))}>{t.firstConcert}</a> {t.aboutBody}</p>
            <a className="under" href={href('/activities')}>
              {t.archiveLink}
            </a>
          </div>
        </section>
        <section className="split-section" id="contact">
          <h2>{t.join}</h2>
          <div className="join-block">
            <div>
              <p>{t.joinText}</p>
              <p className="qq-number">
                {t.qq} <b>949959173</b>
              </p>
              <a className="under" href={href('/schools')}>
                {t.allSchools}
              </a>
            </div>
            <a href="/scta-qrcode.png">
              <Image
                unoptimized
                src="/scta-qrcode.png"
                loading="lazy"
                width="144"
                height="144"
                alt={t.qr}
              />
            </a>
          </div>
        </section>
        <section className="split-section">
          <h2>{t.guide}</h2>
          <div>
            <p>{t.contributeText}</p>
            <div className="link-line">
              <a className="under" href={href('/activities-library')}>
                {t.library}
              </a>
              <a className="under" href={guideForm}>
                {t.contribution}
              </a>
              <a className="under" href={repository + '/issues'}>
                {t.corrections}
              </a>
              <a className="under" href={bilibili}>
                {t.video}
              </a>
            </div>
          </div>
        </section>
      </div>
    </SitePage>
  );
}
