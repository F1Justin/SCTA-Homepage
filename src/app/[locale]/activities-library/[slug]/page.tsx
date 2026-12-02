import Image from 'next/image';
import SitePage from '@/components/layout/SitePage';
import { getBlueprintBySlug, getAllBlueprintSlugs } from '@/lib/content';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { pageMetadata, siteUrl, SITE_URL } from '@/i18n/metadata';
import { setRouteLocale } from '@/i18n/route-locale';
import { getPathname } from '@/i18n/navigation';
import { editorial } from '@/i18n/editorial';
import { Breadcrumbs, JsonLd } from '@/components/editorial/Metadata';
type Props = { params: Promise<{ slug: string; locale: string }> };
export async function generateStaticParams() {
  return (await getAllBlueprintSlugs()).map((slug) => ({ slug }));
}
export async function generateMetadata({ params }: Props) {
  const { slug, locale: raw } = await params,
    locale = setRouteLocale(raw);
  const e = await getBlueprintBySlug(slug, locale);
  if (!e) notFound();
  return pageMetadata(locale, '/activities-library/' + encodeURIComponent(e.slug), {
    title: e.title,
    description: e.summary,
    image: e.coverImage,
  });
}
export default async function Guide({ params }: Props) {
  const { slug, locale: raw } = await params,
    locale = setRouteLocale(raw),
    copy = editorial[locale];
  const e = await getBlueprintBySlug(slug, locale);
  if (!e) notFound();
  const t = await getTranslations({ locale, namespace: 'library' }),
    p = '/activities-library/' + encodeURIComponent(e.slug);
  const fields = [
    ['durationPerRound', e.durationPerRound],
    ['rounds', e.rounds],
    ['participantsPerRound', e.participantsPerRound],
    ['participantCriteria', e.participantCriteria],
  ] as const;
  const supplies = [
    ['hardware', e.hardwareRequirements],
    ['software', e.softwareRequirements],
    ['materials', e.materialsNeeded],
  ] as const;
  return (
    <SitePage locale={locale} path={p}>
      <article className="wrap inner-page guide">
        <Breadcrumbs
          locale={locale}
          trail={[
            [copy.library, '/activities-library'],
            [e.title, p],
          ]}
        />
        <JsonLd
          data={{
            '@type': 'TechArticle',
            headline: e.title,
            description: e.summary,
            publisher: {
              '@type': 'Organization',
              '@id': SITE_URL + '/#organization',
              name: copy.rights,
            },
            url: siteUrl(locale, p),
            inLanguage: e.contentLocale,
          }}
        />
        <a className="backlink" href={getPathname({ locale, href: '/activities-library' })}>
          {copy.library}
        </a>
        <header className="guide-head">
          <p className="guide-type">{e.category.map((c) => c.label).join(' · ')}</p>
          <h1 lang={e.contentLocale}>{e.title}</h1>
          <p lang={e.contentLocale}>{e.summary}</p>
          {locale !== 'zh' && (
            <a className="original-link" href={getPathname({ locale: 'zh', href: p })}>
              {copy.original} · <span lang="zh">{e.originalTitle}</span>
            </a>
          )}
          <dl className="guide-stats">
            {fields.flatMap(([key, value]) =>
              value ? [<dt key={key}>{t(key)}</dt>, <dd key={key + '-v'}>{value}</dd>] : [],
            )}
          </dl>
          {e.coverImage && (
            <Image
              unoptimized
              src={e.coverImage}
              alt=""
              width={700}
              height={394}
              className="guide-cover"
              loading="lazy"
            />
          )}
        </header>
        {(['rules', 'procedure', 'tips'] as const).map(
          (key) =>
            e.sections[key] && (
              <section className="split-section" key={key}>
                <h2>{t(key)}</h2>
                <div
                  className="reading"
                  lang={e.contentLocale}
                  dangerouslySetInnerHTML={{ __html: e.sections[key] }}
                />
              </section>
            ),
        )}
        {supplies.some(([, items]) => items?.length) && (
          <section className="split-section">
            <h2>{t('preparation')}</h2>
            <div className="reading">
              {supplies.map(
                ([key, items]) =>
                  items?.length && (
                    <div key={key}>
                      <h3>{t(key)}</h3>
                      <ul>
                        {items.map((item) => (
                          <li key={item} lang={e.contentLocale}>
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ),
              )}
            </div>
          </section>
        )}
        {e.rewardSuggestion && (
          <section className="split-section">
            <h2>{t('rewardSuggestion')}</h2>
            <p lang={e.contentLocale}>{e.rewardSuggestion}</p>
          </section>
        )}
      </article>
    </SitePage>
  );
}
