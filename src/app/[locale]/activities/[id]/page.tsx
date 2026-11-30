import { getActivityBySlug, getAllActivitySlugs } from '@/lib/content';
import ActivityAnnouncements, { announcementSectionId } from '@/components/ActivityAnnouncements';
import { Link } from '@/i18n/navigation';
import { getActivityAnnouncements } from '@/lib/activity-announcements';
import Image from 'next/image';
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

  const t = await getTranslations({ locale, namespace: 'activities' });

  return (
    <div className="activity-detail container mx-auto px-4 py-8">
      <div className="max-w-6xl mx-auto">
        <div className="activity-detail-layout grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5">
            <div className="relative w-full overflow-hidden rounded-lg sticky top-8">
              {activity.poster ? (
                <Image
                  src={activity.poster.src}
                  alt={activity.title}
                  width={activity.poster.width}
                  height={activity.poster.height}
                  unoptimized={activity.poster.unoptimized}
                  sizes="(max-width: 639px) calc(100vw - 32px), (max-width: 767px) 608px, (max-width: 1023px) 736px, (max-width: 1279px) 400px, 467px"
                  className="w-full h-auto object-contain bg-gray-50 dark:bg-gray-800"
                  priority
                />
              ) : (
                <div className="w-full aspect-video bg-gradient-to-br from-brand-red/20 to-brand-blue/20 flex items-center justify-center">
                  <span className="text-2xl font-bold text-gray-400 dark:text-gray-500">{activity.title}</span>
                </div>
              )}
            </div>
          </div>

          <div className="activity-detail-copy lg:col-span-7">
            <div className="activity-detail-meta">
              <div className="flex flex-wrap items-start gap-4 mb-4">
                <div className="activity-detail-heading flex-1 flex items-start gap-4">
                  <h1 lang="zh" className="activity-detail-title text-4xl font-bold text-brand-red dark:text-red-400 break-words hyphens-auto" style={{ wordBreak: 'break-word' }}>{activity.title}</h1>
                  <span lang="zh" className="inline-flex items-center px-4 h-8 bg-red-50 dark:bg-red-900/30 text-brand-red dark:text-red-400 rounded-full text-sm font-medium flex-shrink-0 mt-2">
                    {activity.category}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 text-gray-600 dark:text-gray-400 mb-8">
                <time dateTime={activity.date}>{formatActivityDate(activity.date, locale)}</time>
                {notices.length ? (
                  <a href={'#' + announcementSectionId} className="text-brand-red dark:text-red-400 underline underline-offset-4">
                    {t('announcements')}
                  </a>
                ) : null}
              </div>
            </div>

            <div lang="zh" className="prose prose-lg max-w-none dark:prose-invert" dangerouslySetInnerHTML={{ __html: activity.contentHtml }} />

            <ActivityAnnouncements notices={notices} locale={locale} title={t('announcements')} />

            <div className="mt-8">
              <Link href="/activities" className="inline-flex items-center text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300">
                {t('backToList')}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
