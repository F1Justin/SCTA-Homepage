import SitePage from '@/components/layout/SitePage';
import { getBlueprintSummaries } from '@/lib/content';
import { setRouteLocale, type LocaleParams } from '@/i18n/route-locale';
import { getPathname } from '@/i18n/navigation';
import { pageMetadata } from '@/i18n/metadata';
import { editorial, guideForm } from '@/i18n/editorial';
import { Breadcrumbs } from '@/components/editorial/Metadata';
import { getTranslations } from 'next-intl/server';
import { one, type QueryParams } from '@/lib/directory-query';
export async function generateMetadata({ params, searchParams }: { params: LocaleParams; searchParams: QueryParams }) {
  const locale = setRouteLocale((await params).locale),
    t = editorial[locale];
  const query = await searchParams;
  return pageMetadata(locale, '/activities-library', {
    title: t.library,
    description: t.libraryIntro,
    filtered: Boolean(one(query.type || query.category)),
  });
}
export default async function Library({
  params,
  searchParams,
}: {
  params: LocaleParams;
  searchParams: QueryParams;
}) {
  const locale = setRouteLocale((await params).locale),
    t = editorial[locale];
  const [all, translation, query] = await Promise.all([
    getBlueprintSummaries(locale),
    getTranslations({ locale, namespace: 'library' }),
    searchParams,
  ]);
  const types = new Map(all.flatMap((e) => e.category.map((c) => [c.id, c.label] as const)));
  const type = one(query.type || query.category);
  const list = type
    ? all.filter((e) => e.category.some((c) => c.id === type || c.label === type))
    : all;
  const href = (p: string) => getPathname({ locale, href: p });
  return (
    <SitePage locale={locale} path="/activities-library" query={query}>
      <div className="wrap inner-page">
        <Breadcrumbs locale={locale} trail={[[t.library, '/activities-library']]} />
        <header className="page-intro">
          <h1>{t.library}</h1>
          <p>{t.libraryIntro}</p>
        </header>
        {types.size > 1 && (
          <form className="filterbar" action={href('/activities-library')}>
            <label>
              <span>{t.kind}</span>
              <select name="type" defaultValue={type}>
                <option value="">{t.anyKind}</option>
                {Array.from(types, ([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <button className="ink-button">{t.search}</button>
          </form>
        )}
        <div className="guide-list">
          {list.map((e) => (
            <a key={e.slug} href={href('/activities-library/' + encodeURIComponent(e.slug))}>
              <h2 lang={e.contentLocale}>{e.title}</h2>
              <p>
                {e.category.map((c) => c.label).join(' / ')}
                {e.participantsPerRound &&
                  ' / ' + translation('participantsPerRound') + ' ' + e.participantsPerRound}
              </p>
              <span className="under">{t.play}</span>
            </a>
          ))}
        </div>
        {!list.length && (
          <p className="empty-state">
            {translation('noBlueprints')}{' '}
            {type && (
              <a className="under" href={href('/activities-library')}>
                {t.reset}
              </a>
            )}
          </p>
        )}
        <a className="ink-button" href={guideForm}>
          {t.contribution}
        </a>
      </div>
    </SitePage>
  );
}
