import { getActivityBySlug, getActivitySummaries, getAllActivitySlugs } from '@/lib/content';
import ActivityAnnouncements, { announcementSectionId } from '@/components/ActivityAnnouncements';
import PosterViewer from '@/components/PosterViewer';
import { Link } from '@/i18n/navigation';
import { getActivityAnnouncements } from '@/lib/activity-announcements';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { setRouteLocale } from '@/i18n/route-locale';
import { formatActivityDate } from '@/i18n/activity-date';
import { pageMetadata } from '@/i18n/metadata';

interface ActivityPageProps {
  params: Promise<{ id: string; locale: string }>;
}

export async function generateStaticParams() {
  const slugs = await getAllActivitySlugs();
  return slugs.map((id) => ({ id }));
}

export async function generateMetadata({ params }: ActivityPageProps): Promise<Metadata> {
  const { id, locale: routeLocale } = await params;
  const locale = setRouteLocale(routeLocale);
  const activity = await getActivityBySlug(id);
  if (!activity) {
    const t = await getTranslations({ locale, namespace: 'activities' });
    return { title: t('notFound'), robots: { index: false } };
  }

  return pageMetadata(locale, `/activities/${encodeURIComponent(activity.slug)}`, {
    title: activity.title,
    description: activity.description,
    image: activity.poster?.src,
  });
}

export default async function ActivityPage({ params }: ActivityPageProps) {
  const { id, locale: routeLocale } = await params;
  const locale = setRouteLocale(routeLocale);
  const activity = await getActivityBySlug(id);
  if (!activity) notFound();

  const notices = await getActivityAnnouncements(activity.slug);

  if (activity.slug === 'jiyouying-vi') {
    const { default: JiyouyingVi } = await import('@/components/jiyouying-vi/JiyouyingVi');
    return <JiyouyingVi activity={activity} locale={locale} notices={notices} />;
  }

  const [t, summaries] = await Promise.all([
    getTranslations({ locale, namespace: 'activities' }),
    getActivitySummaries(),
  ]);

  const currentIndex = summaries.findIndex(item => item.slug === activity.slug);
  const newerActivity = currentIndex > 0 ? summaries[currentIndex - 1] : null;
  const olderActivity = currentIndex >= 0 && currentIndex < summaries.length - 1 ? summaries[currentIndex + 1] : null;

  return (
    <div className="activity-detail container mx-auto px-4 py-6 sm:py-10">
      <div className="max-w-6xl mx-auto">
        <div className="mb-5 sm:mb-7">
          <Link
            href="/activities"
            className="inline-flex items-center text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-brand-red dark:hover:text-red-400 transition-colors"
          >
            {t('backToList')}
          </Link>
        </div>

        <div className="activity-detail-layout grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          <div className="lg:col-span-5">
            <div className="sticky top-24">
              {activity.poster ? (
                <PosterViewer
                  poster={activity.poster}
                  alt={activity.title}
                  sizes="(max-width: 639px) calc(100vw - 32px), (max-width: 767px) 608px, (max-width: 1023px) 736px, (max-width: 1279px) 400px, 467px"
                  viewOriginalLabel={t('viewOriginalPoster')}
                  openOriginalLabel={t('openOriginal')}
                  closeLabel={t('close')}
                />
              ) : (
                <div className="w-full aspect-video rounded-xl border border-gray-200 dark:border-gray-700 bg-gradient-to-br from-brand-red/20 to-brand-blue/20 flex items-center justify-center p-6 text-center">
                  <span lang="zh" className="text-2xl font-bold text-gray-500 dark:text-gray-400">{activity.title}</span>
                </div>
              )}
            </div>
          </div>

          <div className="activity-detail-copy lg:col-span-7">
            <header className="activity-detail-meta pb-6 mb-7 border-b border-gray-200/80 dark:border-gray-700/80">
              <div className="activity-detail-heading flex flex-wrap items-start gap-3 mb-3.5">
                <h1 lang="zh" className="activity-detail-title flex-1 text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white tracking-tight break-words hyphens-auto" style={{ wordBreak: 'break-word' }}>
                  {activity.title}
                </h1>
                {activity.category ? (
                  <span lang="zh" className="inline-flex items-center px-3.5 h-7 bg-brand-red/10 dark:bg-red-900/35 text-brand-red dark:text-red-300 border border-brand-red/20 dark:border-red-400/25 rounded-full text-xs sm:text-sm font-semibold flex-shrink-0 mt-1">
                    {activity.category}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-600 dark:text-gray-400">
                <time dateTime={activity.date} className="inline-flex items-center gap-1.5 tabular-nums font-medium">
                  <svg aria-hidden="true" className="h-4 w-4 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  {formatActivityDate(activity.date, locale)}
                </time>
                {notices.length ? (
                  <a
                    href={'#' + announcementSectionId}
                    className="inline-flex items-center gap-1 text-brand-red dark:text-red-400 font-medium hover:underline underline-offset-4"
                  >
                    {t('announcementsCount', { count: notices.length })}
                  </a>
                ) : null}
              </div>
            </header>

            <div
              lang="zh"
              className="prose prose-base sm:prose-lg max-w-none dark:prose-invert prose-headings:tracking-tight prose-a:text-brand-red dark:prose-a:text-red-400 prose-a:underline-offset-4 prose-img:rounded-lg prose-img:border prose-img:border-gray-200/80 dark:prose-img:border-gray-700/80"
              dangerouslySetInnerHTML={{ __html: activity.contentHtml }}
            />

            <ActivityAnnouncements notices={notices} locale={locale} title={t('announcements')} />

            {(newerActivity || olderActivity) ? (
              <nav aria-label={t('pageTitle')} className="mt-10 pt-6 border-t border-gray-200/80 dark:border-gray-700/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {newerActivity ? (
                  <Link
                    href={`/activities/${encodeURIComponent(newerActivity.slug)}`}
                    prefetch={false}
                    className="group flex flex-col justify-between p-4 rounded-xl border border-gray-200/80 dark:border-gray-700/80 bg-gray-50/60 dark:bg-gray-800/50 hover:border-brand-red/40 dark:hover:border-red-400/40 transition-colors"
                  >
                    <span className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">← {t('previousActivity')}</span>
                    <span lang="zh" className="text-sm font-semibold text-gray-900 dark:text-gray-100 group-hover:text-brand-red dark:group-hover:text-red-400 line-clamp-1">
                      {newerActivity.title}
                    </span>
                  </Link>
                ) : <div className="hidden sm:block" />}
                {olderActivity ? (
                  <Link
                    href={`/activities/${encodeURIComponent(olderActivity.slug)}`}
                    prefetch={false}
                    className="group flex flex-col justify-between p-4 rounded-xl border border-gray-200/80 dark:border-gray-700/80 bg-gray-50/60 dark:bg-gray-800/50 hover:border-brand-red/40 dark:hover:border-red-400/40 transition-colors sm:text-right"
                  >
                    <span className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{t('nextActivity')} →</span>
                    <span lang="zh" className="text-sm font-semibold text-gray-900 dark:text-gray-100 group-hover:text-brand-red dark:group-hover:text-red-400 line-clamp-1">
                      {olderActivity.title}
                    </span>
                  </Link>
                ) : null}
              </nav>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
