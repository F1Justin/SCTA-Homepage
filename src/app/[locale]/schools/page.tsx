import Image from 'next/image';
import SitePage from '@/components/layout/SitePage';
import { getSchools } from '@/data/schools';
import { setRouteLocale, type LocaleParams } from '@/i18n/route-locale';
import { editorial } from '@/i18n/editorial';
import { pageMetadata } from '@/i18n/metadata';
import { getPathname } from '@/i18n/navigation';
import { Breadcrumbs } from '@/components/editorial/Metadata';
import { norm, one, type QueryParams } from '@/lib/directory-query';

export async function generateMetadata({ params, searchParams }: { params: LocaleParams; searchParams: QueryParams }) {
  const locale = setRouteLocale((await params).locale);
  const t = editorial[locale];
  return pageMetadata(locale, '/schools', {
    title: t.schools,
    description: t.schoolIntro,
    filtered: Boolean(one((await searchParams).q)),
  });
}

export default async function Schools({
  params,
  searchParams,
}: {
  params: LocaleParams;
  searchParams: QueryParams;
}) {
  const locale = setRouteLocale((await params).locale);
  const t = editorial[locale];
  const query = await searchParams;
  const q = one(query.q);
  const catalogs = (['zh', 'en', 'ja'] as const).map((l) => getSchools(l));
  const schools = getSchools(locale).filter(
    (s, i) =>
      !q ||
      norm(
        [s.id, ...catalogs.flatMap((c) => [c[i].name, ...c[i].groups.map((g) => g.name)])].join(
          ' ',
        ),
      ).includes(norm(q)),
  );
  const href = (p: string) => getPathname({ locale, href: p });

  return (
    <SitePage locale={locale} path="/schools" query={query}>
      <div className="scta-page-surface schools-directory-page">
        <div className="content-wrap">
          <Breadcrumbs locale={locale} trail={[[t.schools, '/schools']]} />
          <header className="section-head schools-dir-head">
            <div className="section-head-left">
              <h1>{t.schools}</h1>
              <p className="section-head-intro">{t.schoolIntro}</p>
            </div>
            <form
              className="schools-dir-search"
              role="search"
              aria-label={t.allSchools}
              action={href('/schools')}
              method="get"
            >
              <input
                name="q"
                type="search"
                className="search-input"
                defaultValue={q}
                placeholder={t.schoolFind}
                aria-label={t.schoolFind}
              />
              <button className="scta-btn scta-btn-primary schools-dir-btn" type="submit">
                {t.search}
              </button>
              {q && (
                <a className="schools-dir-reset" href={href('/schools')}>
                  {t.reset}
                </a>
              )}
            </form>
          </header>

          {schools.length > 0 ? (
            <div className="crest-grid" role="list">
              {schools.map((s) => (
                <a
                  key={s.id}
                  href={href('/schools/' + s.id)}
                  className="crest-tile crest-tile-link"
                  role="listitem"
                >
                  <div className="crest-stage">
                    <Image
                      unoptimized
                      src={s.logo}
                      width={120}
                      height={120}
                      loading="lazy"
                      alt=""
                      className="crest-logo"
                    />
                  </div>
                  <span className="crest-name" lang={s.contentLocale}>
                    {s.name}
                  </span>
                </a>
              ))}
            </div>
          ) : (
            <p className="schools-dir-empty">{t.noSchools}</p>
          )}
        </div>
      </div>
    </SitePage>
  );
}
