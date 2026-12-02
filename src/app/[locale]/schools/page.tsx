import Image from 'next/image';
import SitePage from '@/components/layout/SitePage';
import { getSchools } from '@/data/schools';
import { setRouteLocale, type LocaleParams } from '@/i18n/route-locale';
import { editorial } from '@/i18n/editorial';
import { pageMetadata } from '@/i18n/metadata';
import { getPathname } from '@/i18n/navigation';
import { Breadcrumbs } from '@/components/editorial/Metadata';
import { norm, one, type QueryParams } from '@/lib/directory-query';

export async function generateMetadata({ params }: { params: LocaleParams }) {
  const locale = setRouteLocale((await params).locale),
    t = editorial[locale];
  return pageMetadata(locale, '/schools', { title: t.schools, description: t.schoolIntro });
}
export default async function Schools({
  params,
  searchParams,
}: {
  params: LocaleParams;
  searchParams: QueryParams;
}) {
  const locale = setRouteLocale((await params).locale),
    t = editorial[locale];
  const query = await searchParams,
    q = one(query.q);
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
      <div className="wrap inner-page">
        <Breadcrumbs locale={locale} trail={[[t.schools, '/schools']]} />
        <header className="page-intro">
          <h1>{t.schools}</h1>
          <p>{t.schoolIntro}</p>
        </header>
        <form
          className="filterbar member-filter"
          role="search"
          aria-label={t.allSchools}
          action={href('/schools')}
        >
          <label className="search-field">
            <span>{t.allSchools}</span>
            <input name="q" type="search" defaultValue={q} placeholder={t.schoolFind} />
          </label>
          <button className="ink-button">{t.search}</button>
          {q && (
            <a className="under" href={href('/schools')}>
              {t.reset}
            </a>
          )}
        </form>
        <ul className="member-list">
          {schools.map((s) => (
            <li key={s.id}>
              <a href={href('/schools/' + s.id)}>
                <Image unoptimized src={s.logo} width="70" height="70" loading="lazy" alt="" />
                <strong lang={s.contentLocale}>{s.name}</strong>
              </a>
            </li>
          ))}
        </ul>
        {!schools.length && <p className="empty-state">{t.noSchools}</p>}
      </div>
    </SitePage>
  );
}
